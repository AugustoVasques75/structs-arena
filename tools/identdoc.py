from pathlib import Path
import re
import sys

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(f"Uso: python {Path(sys.argv[0]).name} <file.js>")
        sys.exit(2)

    try:

        source = Path(sys.argv[1]).resolve()
        if not source.is_file():
            raise FileNotFoundError(f"File not found: {source}")

        output = source

        if not source.exists():
            raise FileNotFoundError(f"File not found: {source}")

        lines = source.read_text(encoding="utf-8").splitlines(keepends=True)

        result = []
        inside = False
        indent = ""

        for line in lines:
            if not inside:
                match = re.match(r"^([ \t]*)/\*\*", line)

                if match:
                    indent = match.group(1)
                    inside = True
                    result.append(line)
                    continue

                result.append(line)
                continue

            ending = "\r\n" if line.endswith("\r\n") else "\n" if line.endswith("\n") else "\r" if line.endswith("\r") else ""
            content = line.strip()

            result.append(indent + " " + content + ending)

            if content.startswith("*/"):
                inside = False
                indent = ""

        if inside:
            raise RuntimeError("Foi found um block JSDoc sem closing.")

        output.write_text("".join(result), encoding="utf-8")

        print(f"File criado: {output}")
        print(f"Blocos JSDoc processados: {sum(1 for line in lines if re.match(r'^[ \t]*/\*\*', line))}")

    except Exception as exc:
        print(f"Erro: {exc}", file=sys.stderr)
        sys.exit(1)
