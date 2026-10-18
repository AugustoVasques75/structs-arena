#!/usr/bin/env python3
import os
import sys
import re
from pathlib import Path

def validate_package_name(name):
    """Validate package name: lowercase, alphanumeric, hyphens allowed (not at edges or consecutive)."""
    pattern = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    return re.match(pattern, name) is not None

def get_package_name():
    """Prompt user for package name until valid."""
    while True:
        name = input("Package name (lowercase, alphanumeric, hyphens allowed): ").strip()
        if not name:
            print("Name cannot be empty.")
            continue
        if not validate_package_name(name):
            print("Invalid name. Use lowercase, alphanumeric, and hyphens (no underscores, no uppercase).")
            continue
        return name

def create_package_json(base_dir, package_name ):
    package_json_content = f"""{{
    "name": "@structs-arena/{package_name}",
    "version": "0.0.1",
    "type": "module",
    "main": "src/index.js",
    "license": "MIT",
    "description": "",
    "author": "",
    "keywords": [],
    "scripts": {{
    "test": "node --test"
    }},
    "dependencies": {{
    "balloc": "^1.0.1"
    }},
    "devDependencies": {{
    "jest": "^30.5.2"
    }},
    "overrides": {{
    "esbuild": "^0.28.1",
    "sprintf-js": "^1.1.3",
    "js-yaml": "^4.1.0",
    "argparse": "^2.0.1",
    "glob": "^13.0.6"
    }}
}}
    """
    (base_dir / "package.json").write_text(package_json_content, encoding="utf-8")

def create_src_index(src_dir, package_name ):
    index_js_content = """
// @structs-arena/{package_name}

export default function sum(a, b) {
    return a + b;
}
    """
    (src_dir / "index.js").write_text(index_js_content, encoding="utf-8")

def create_readme(base_dir, package_name):
    # Create README.md
    readme_content = f"""# @structs-arena/{package_name}

## Installation

```bash
npm install @structs-arena/{package_name}
```

## Usage

```javascript
import sum from '@structs-arena/{package_name}';

console.log(sum(2, 3)); // 5
```

## License

MIT
    """
    (base_dir / "README.md").write_text(readme_content, encoding="utf-8")


def create_package(package_name):
    """Create package structure with all files."""
    base_dir = Path("packages") / package_name
    src_dir = base_dir / "src"
    
    # Create directories
    base_dir.mkdir(parents=True, exist_ok=True)
    src_dir.mkdir(exist_ok=True)

    try:
        create_package_json(base_dir, package_name)    
        print(f"✓  - package.json")
    except Exception as e:
        print(f"❌  - package.json", " ", e)

    try:
        create_src_index(src_dir, package_name)   
        print(f"✓  - src/index.js")
    except Exception as e:
        print(f"❌  - src/index.js", " ", e)

    try:
        create_readme(base_dir, package_name)   
        print(f"✓  - README.md")
    except Exception as e:
        print(f"❌  - README.md", " ", e)
     
    print(f"\n✓ Package created: packages/{package_name}/")

def main():
    """Main entry point."""
    print("=== Create New Package ===\n")
    package_name = get_package_name()
    create_package(package_name)

if __name__ == "__main__":
    main()
