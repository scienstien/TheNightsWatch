import os
import sys
import json
import shutil
import tempfile
import subprocess
import logging
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="The Night's Watch Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Resolve the syft binary path — installed in the venv Scripts directory
SYFT_BIN = os.path.join(os.path.dirname(sys.executable), "syft.exe")
if not os.path.exists(SYFT_BIN):
    # Fallback: try just "syft" on PATH
    SYFT_BIN = "syft"


# Request validator
class RepoRequest(BaseModel):
    repo_url: str


def _clone_repo(repo_https_url: str, dest_dir: str) -> None:
    """Shallow-clone a public GitHub repository into *dest_dir*."""
    cmd = [
        "git", "clone",
        "--depth", "1",          # shallow clone — faster, less disk
        "--single-branch",
        repo_https_url,
        dest_dir,
    ]
    logger.info("Cloning repo: %s", " ".join(cmd))
    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=120,             # 2-minute timeout for clone
    )
    if result.returncode != 0:
        err_msg = result.stderr.strip() or result.stdout.strip() or "Unknown git error"
        raise RuntimeError(f"git clone failed: {err_msg}")


def _run_syft_scan(scan_dir: str) -> dict:
    """Run anchore-syft on a local directory and return parsed JSON."""
    cmd = [
        SYFT_BIN,
        "scan",
        f"dir:{scan_dir}",
        "-o", "syft-json",
        "-q",                    # quiet — suppress progress to stderr
    ]
    logger.info("Running syft: %s", " ".join(cmd))
    result = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=300,             # 5-minute timeout for scan
    )
    if result.returncode != 0:
        err_msg = result.stderr.strip() or "Syft scan returned a non-zero exit code"
        raise RuntimeError(f"syft scan failed: {err_msg}")

    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Failed to parse syft JSON output: {exc}")


def _extract_dependencies(syft_output: dict) -> list[dict]:
    """Transform the raw syft artifacts array into a clean list of deps."""
    artifacts = syft_output.get("artifacts") or []
    deps: list[dict] = []

    for pkg in artifacts:
        # Extract licenses — syft stores them in different shapes depending
        # on the cataloger; normalise to a flat list of strings.
        raw_licenses = pkg.get("licenses") or []
        license_names: list[str] = []
        for lic in raw_licenses:
            if isinstance(lic, str):
                license_names.append(lic)
            elif isinstance(lic, dict):
                # syft-json v13+ uses {"value": "MIT", "spdxExpression": "MIT", ...}
                name = lic.get("value") or lic.get("spdxExpression") or ""
                if name:
                    license_names.append(name)

        deps.append({
            "name": pkg.get("name", ""),
            "version": pkg.get("version", ""),
            "type": pkg.get("type", ""),
            "language": pkg.get("language", ""),
            "licenses": license_names,
            "purl": pkg.get("purl", ""),
        })

    # Sort by name for deterministic output
    deps.sort(key=lambda d: d["name"].lower())
    return deps


def _build_summary(deps: list[dict]) -> dict:
    """Build aggregate stats from the extracted dependency list."""
    languages: set[str] = set()
    pkg_types: set[str] = set()

    for d in deps:
        if d["language"]:
            languages.add(d["language"])
        if d["type"]:
            pkg_types.add(d["type"])

    return {
        "total_packages": len(deps),
        "languages": sorted(languages),
        "package_types": sorted(pkg_types),
    }


@app.post("/api/analyze")
async def analyze_repo(request: RepoRequest):
    url = request.repo_url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="Repository URL cannot be empty")

    # Simple validation for GitHub URL
    if not url.startswith("https://github.com/") and not url.startswith("git@github.com:"):
        raise HTTPException(
            status_code=400,
            detail="Invalid repository link. Please provide a public GitHub URL (e.g., https://github.com/user/repo)"
        )

    # Parse owner and repo name
    clean_url = url
    if clean_url.endswith(".git"):
        clean_url = clean_url[:-4]

    if clean_url.startswith("https://github.com/"):
        parts = clean_url.replace("https://github.com/", "").split("/")
    else:
        parts = clean_url.replace("git@github.com:", "").split("/")

    if len(parts) < 2 or not parts[0] or not parts[1]:
        raise HTTPException(
            status_code=400,
            detail="Could not parse GitHub owner and repository name from the URL"
        )

    owner = parts[0]
    repo = "/".join(parts[1:])
    https_url = f"https://github.com/{owner}/{repo}.git"

    # ── Clone → Scan → Cleanup ──────────────────────────
    tmp_dir = tempfile.mkdtemp(prefix="nightswatch_")
    clone_path = os.path.join(tmp_dir, repo)

    try:
        # 1. Clone the repository
        _clone_repo(https_url, clone_path)

        # 2. Run syft scan
        syft_output = _run_syft_scan(clone_path)

        # 3. Extract and reshape dependencies
        dependencies = _extract_dependencies(syft_output)
        scan_summary = _build_summary(dependencies)

    except subprocess.TimeoutExpired:
        raise HTTPException(
            status_code=504,
            detail="The operation timed out. The repository may be too large to scan."
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))
    except Exception as exc:
        logger.exception("Unexpected error during repo analysis")
        raise HTTPException(
            status_code=500,
            detail=f"An unexpected error occurred: {exc}"
        )
    finally:
        # Always clean up the temp clone
        shutil.rmtree(tmp_dir, ignore_errors=True)

    return {
        "status": "success",
        "message": "Successfully analyzed repository dependencies.",
        "data": {
            "owner": owner,
            "repo": repo,
            "full_name": f"{owner}/{repo}",
            "html_url": f"https://github.com/{owner}/{repo}",
            "scan_summary": scan_summary,
            "dependencies": dependencies,
        }
    }


# Serving the static frontend build
frontend_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))

# Setup dynamic exception handler for SPA routing
@app.exception_handler(404)
async def custom_404_handler(request, exc):
    if request.url.path.startswith("/api"):
        return JSONResponse(status_code=404, content={"detail": "Not Found"})

    index_path = os.path.join(frontend_dist, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)

    return JSONResponse(status_code=404, content={"detail": "Frontend build not found. Please build frontend first."})

# Serve other static files in frontend/dist at / (js, css, images, etc.)
# This mount must be registered last to avoid capturing other API paths
if os.path.exists(frontend_dist):
    app.mount("/", StaticFiles(directory=frontend_dist, html=True), name="frontend")
