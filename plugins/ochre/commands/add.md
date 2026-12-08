---
description: Add Ochre components to this Angular app with the ochreui CLI
argument-hint: <component...>
allowed-tools: Bash(npx ochreui@latest add:*), Bash(npx ochreui@latest list)
---

Add these Ochre components to this Angular app: $ARGUMENTS

1. If no name was given, or a name is not an exact Ochre name, find the component first with the ochre MCP server (search_components or list_components) and confirm the choice with the user.
2. Read each component with get_component before writing code for it. Never guess an input, output or type.
3. From the Angular workspace root, run `npx ochreui@latest add <name...>`. It copies each file into src/app/ui/ and sets up ochre.css the first time.
4. A Pro component needs a licence and OCHRE_KEY. If the CLI asks for a key, tell the user how to get one (https://ochreui.dev/pricing) instead of retrying.
5. Show the import line the CLI printed, add the component to the standalone component's imports, and wire it following the ochre skill.
