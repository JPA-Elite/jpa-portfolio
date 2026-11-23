import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import unquote

DEFAULT_IMAGE = os.getenv("DOCKER_IMAGE", "flask_image")
ACCEPTED = {
    "CVE-2026-107493": {
        "package": "openssl",
        "version": "3.5.9-1~deb13u1",
        "reason": "PEM_X509_INFO_read_bio_ex use-after-free; Python ssl/requests never call that API",
    },
    "CVE-2026-84786": {
        "package": "openssl",
        "version": "3.5.9-1~deb13u1",
        "reason": "NULL dereference in DANE TLSA processing; Python ssl has no DANE support",
    },
    "CVE-2026-121482": {
        "package": "openssl",
        "version": "3.5.9-1~deb13u1",
        "reason": "Quadratic CPU in CMS/PKCS#7 SignedData CRL verification; not used by this app",
    },
    "CVE-2026-107496": {
        "package": "openssl",
        "version": "3.5.9-1~deb13u1",
        "reason": "Infinite loop in CMS_encrypt() for EC group order 1; CMS encryption not used",
    },
    "CVE-2025-47273": {
        "package": "setuptools",
        "version": "70.3.0",
        "reason": "pip bundles only pkg_resources 70.3.0; the vulnerable setuptools package_index path is not shipped",
    },
}
GREEN = "\033[32m"
RED = "\033[31m"
YELLOW = "\033[33m"
RESET = "\033[0m"


def scout_scan(image, output_path):
    command = [
        "docker",
        "scout",
        "cves",
        image,
        "--only-severity",
        "critical,high",
        "--format",
        "sarif",
        "--output",
        str(output_path),
    ]
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        sys.stderr.write(result.stdout)
        sys.stderr.write(result.stderr)
        raise SystemExit(2)


def package_identity(message):
    match = re.search(r"Package\s*:\s*(\S+)", message)
    if not match:
        return "", ""
    purl = match.group(1)
    without_type = purl.split("/", 1)[-1]
    if "@" not in without_type:
        return unquote(without_type), ""
    name, version = without_type.rsplit("@", 1)
    return unquote(name.split("/")[-1]), unquote(version.split("?", 1)[0])


def load_results(report):
    runs = report.get("runs") or []
    if not runs:
        return []
    return runs[0].get("results") or []


def main():
    image = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_IMAGE
    handle = tempfile.NamedTemporaryFile(suffix=".sarif", delete=False)
    handle.close()
    report_path = Path(handle.name)
    try:
        print(f"Scanning {image} for critical and high vulnerabilities...")
        scout_scan(image, report_path)
        report = json.loads(report_path.read_text(encoding="utf-8"))
    finally:
        report_path.unlink(missing_ok=True)

    accepted = []
    blocking = []
    for item in load_results(report):
        cve = item.get("ruleId", "")
        message = (item.get("message") or {}).get("text", "")
        package, version = package_identity(message)
        exception = ACCEPTED.get(cve)
        matches = (
            exception
            and exception["package"] == package
            and exception["version"] == version
        )
        if matches:
            accepted.append((cve, package, version, exception["reason"]))
        else:
            blocking.append((cve, package, version))

    for cve, package, version, reason in accepted:
        print(f"{YELLOW}ACCEPTED{RESET} {cve} in {package} {version} - {reason}")

    if blocking:
        print()
        for cve, package, version in blocking:
            label = f"{package} {version}".strip() or "unknown package"
            print(f"{RED}BLOCKING{RESET} {cve} in {label}")
        print(f"\n{RED}{len(blocking)} unaccepted critical/high vulnerabilities found.{RESET}")
        return 1

    print(f"\n{GREEN}No unaccepted critical/high vulnerabilities in {image}.{RESET}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
