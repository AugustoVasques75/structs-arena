#!/usr/bin/env python3

import re
from pathlib import Path


PACKAGE_SCOPE = "@structs-arena"


def validate_package_name(name):
    pattern = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    return re.fullmatch(pattern, name) is not None

def get_package_name():
    while True:
        name = input("Package name (lowercase, alphanumeric, hyphens allowed): ").strip()

        if not name:
            print("Name cannot be empty.")
            continue

        if not validate_package_name(name):
            print("Invalid name. Use lowercase, alphanumeric, and hyphens.")
            continue

        return name
def create_vscode(vscode_dir, package_name):
    launch_json_content = f"""\
{{
  "version": "0.2.0",
  "configurations": [
    {{
      "type": "node",
      "name": "vscode-jest-tests.v2.{package_name}",
      "request": "launch",
      "runtimeExecutable": "node",
      "runtimeArgs": ["--experimental-vm-modules"],
      "program": "${{workspaceFolder}}/node_modules/jest/bin/jest.js",
      "args": [
        "--runInBand",
        "--watchAll=false",
        "tests/index.test.js"
      ],      
      "cwd": "${{workspaceFolder}}",
      "console": "integratedTerminal",
      "internalConsoleOptions": "neverOpen",
      "disableOptimisticBPs": true
    }}
  ]
}}
"""

    (vscode_dir / "launch.json").write_text(launch_json_content, encoding="utf-8")

def create_tests(base_dir):
    tests_dir = base_dir / "tests"
    tests_dir.mkdir()

    (tests_dir / "index.test.js").touch()
    (tests_dir / "index.perf.js").touch()

def create_package_json(base_dir, package_name):
    package_json_content = f"""\
{{
    "name": "{PACKAGE_SCOPE}/{package_name}",
    "version": "1.0.0",
    "type": "module",
    "main": "./src/index.js",
    "license": "MIT",
    "description": "",
    "author": "",
    "keywords": [],
    "scripts": {{
        "test": "node --experimental-vm-modules ../../node_modules/jest/bin/jest.js",
         "test:debug": "node --experimental-vm-modules ../../node_modules/jest/bin/jest.js"
    }},
    "dependencies": {{
        "balloc": "^1.0.1"
    }}
}}
"""

    (base_dir / "package.json").write_text(package_json_content, encoding="utf-8")


def create_src_index(src_dir):
    index_js_content = """\
export default function sum(a, b) {
    return a + b;
}
"""

    (src_dir / "index.js").write_text(index_js_content, encoding="utf-8")


def create_readme(base_dir, package_name):
    package_full_name = f"{PACKAGE_SCOPE}/{package_name}"

    readme_content = f"""\
# {package_full_name}

## Installation

```bash
npm install {package_full_name}
```

## Usage

```javascript
import sum from "{package_full_name}";

console.log(sum(2, 3)); // 5
```

## License

MIT
"""

    (base_dir / "README.md").write_text(readme_content, encoding="utf-8")


def create_package(package_name):
    """Create a new package inside the monorepo."""
    base_dir = Path("packages") / package_name
    src_dir = base_dir / "src"
    vscode_dir = base_dir / ".vscode"

    if base_dir.exists():
        raise FileExistsError(f"Package already exists: {base_dir}")

    base_dir.mkdir(parents=True)
    vscode_dir.mkdir()
    src_dir.mkdir()

    create_package_json(base_dir, package_name)
    print("✓ package.json")

    create_vscode(vscode_dir, package_name)
    print("✓ .vscode/launch.json")

    create_src_index(src_dir)
    print("✓ src/index.js")

    create_tests(base_dir)
    print("✓ tests/index.test.js")

    create_readme(base_dir, package_name)
    print("✓ README.md")

    print(f"\n✓ Package created: {base_dir}/")


def main():
    print("=== Create New Package ===\n")
    package_name = get_package_name()

    try:
        create_package(package_name)
    except Exception as exc:
        print(f"\n✗ Failed to create package: {exc}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
