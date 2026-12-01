// github edit  : https://github.com/stopsopa/xx/edit/main/templates/xx.ts

// in order to run any xx command with custom export env var:
// (shopt -s expand_aliases; export ENVFILE=.env.ci; xx "docker up")

// 🚀 -
// ✅ -
// ⚙️  -
// 🗑️  -
// 🛑 -
// to call other xx commands from inside any xx command use:
//    shopt -s expand_aliases && source ~/.bashrc
// after that just do:
//   xx <command_name>
const S = "\\";
const GRAY = "\x1b[38;5;244m",
  BLACK = "\x1b[30m",
  RED = "\x1b[31m",
  GREEN = "\x1b[32m",
  YELLOW = "\x1b[33m",
  BLUE = "\x1b[34m",
  MAGENTA = "\x1b[35m",
  CYAN = "\x1b[36m",
  WHITE = "\x1b[37m",
  BOLD = "\x1b[1m",
  REVERSE = "\x1b[7m",
  RESET = "\x1b[0m";

const enter = `printf '\n${GREEN}Press Enter to continue (any other key exits)...${RESET}\n';old=$(stty -g);stty -icanon -echo
IFS= read -r -n1 k 2>/dev/null||IFS= read -r k;stty "$old"
[ -n "$k" ]&&exit 0;`;

const esc = `printf '\n${GREEN}Press any key to continue (Esc to exit)...${RESET}\n';old=$(stty -g);stty -icanon -echo
IFS= read -r -n1 k 2>/dev/null||IFS= read -r k;stty "$old"
[ "$k" = "$(printf '\\033')" ]&&exit 0;`;

type Command = {
  // required. Shell script, written to xx_generated.sh and executed with /bin/bash
  command: string;
  // default: name of the command. Shown under the menu for the selected row
  description?: string;
  // default: false = run straight away
  // true = ask "Run command?" first (XX_CONFIRM=false skips the question)
  confirm?: boolean;
  // default: false = executed with /bin/bash as a separate process
  // true = sourced in the current shell (cd, export, source venv/bin/activate stay after it ends)
  source?: boolean;
  // default: 0. Lower goes first: negative = top, positive = bottom
  // commands with the same order stay in the order of this file
  order?: number;
};

type Commands = Record<string, Command>;

type Ctx = {
  // arguments given after the name of the command: xx <name> [args]
  args: string[];
  // directory xx was called in. The script of the command is executed there,
  // also when this file lives somewhere else (xx --config <path>, XX_CONFIG)
  cwd: string;
  // absolute path of this file
  configPath: string;
  // absolute path of the directory of this file, to reach files living next to it:
  //   command: `/bin/bash "${ctx.configDir}/xx/tool.sh" "\${@}"`
  configDir: string;
};

export default (setup: Commands, ctx: Ctx): Commands => {
  return {
    help: {
      command: `
set -e  
# git config core.excludesFile .git/.gitignore_local
# read -p "       Press enter to continue\\n\\n"
source .env
source .env.sh
        
cat <<EEE

  🐙 GitHub: $(git ls-remote --get-url origin | awk '{\$1=\$1};1' | tr -d '\\n' | sed -E 's/git@github\\.com:([^/]+)\\/(.+)\\.git/https:\\/\\/github.com\\/\\1\\/\\2/g')

  server:
    http://0.0.0.0:\${NODE_API_PORT}/src/game.html

EEE

      `,
      description: "Status of all things and help page",
      confirm: false,
    },
    [`build`]: {
      command: `
set -e        
export NODE_OPTIONS=""
/bin/bash build.sh        
`,
      description: `preprocessor + vendor + transpilation of each src/**/*.ts to *.js next to the original  [build.sh]`,
      confirm: false,
    },
    [`start`]: {
      command: `
set -e        
export NODE_OPTIONS=""        
/bin/bash dev.sh         
`,
      description: `launch tsc in watch mode (transpilation of src/**/*.ts), esbuild in watch mode (bundling of pages/**) and the server - will NOT launch browser nor IDE  [dev.sh]`,
      confirm: false,
    },
    [`typecheck`]: {
      command: `
set -e
export NODE_OPTIONS=""
pnpm run typecheck "\${@}"
`,
      description: `typecheck all src/**/*.ts (also tests), emits nothing. Arguments go to tsc, e.g.: xx typecheck --watch`,
    },
    [`transpile`]: {
      command: `
set -e
export NODE_OPTIONS=""
pnpm run transpile "\${@}"
`,
      description: `transpile each src/**/*.ts to *.js next to the original, no typechecking. Arguments go to tsc, e.g.: xx transpile --watch`,
    },
    [`bundle`]: {
      command: `
set -e
export NODE_OPTIONS=""
pnpm run bundle "\${@}"
`,
      description: `esbuild: bundle pages/rubiksrace/leaderboard.entry.tsx (account of the leaderboard: firebase + react) to build/. Watch mode is part of: xx start`,
    },
    [`test`]: {
      command: `
set -e   
export NODE_OPTIONS=""  
cat <<EEE

/bin/bash test.sh --help

EEE
`,
      description: `helper script running all unit tests (node:test, straight from *.test.ts files)`,
      confirm: false,
    },
    [`testall`]: {
      command: `
set -e        
export NODE_OPTIONS=""
/bin/bash testall.sh	        
`,
      description: `everything which has to pass before a push: build, typecheck and all unit tests  [testall.sh]`,
      confirm: false,
    },
    [`preprocessor`]: {
      command: `
set -e    
export NODE_OPTIONS=""     
pnpm run preprocessor
`,
      description: `generate build/preprocessed.js: env vars from .env exposed to the browser (mask: EXPOSE_EXTRA_ENV_VARIABLES)`,
      confirm: false,
    },
    [`tiles check`]: {
      command: `
set -e
export NODE_OPTIONS=""
pnpm run transpile
pnpm run tiles:check "\${@}"
`,
      description: `check styles of the tiles (src/styles) in a real browser and save pictures of them to var/tiles-check. Arguments: names of the styles, none = all. See PLUGIN_LIKE_STYLES.md`,
    },
    [`style:check`]: {
      command: `
set -e
./node_modules/.bin/prettier --config prettier.config.mts --check .
      `,
      description: `check formatting of all files with prettier, changes nothing (the same is executed in github actions)`,
      confirm: false,
    },
    [`style:fix`]: {
      command: `
set -e

cat <<EEE

./node_modules/.bin/prettier --config prettier.config.mts --write .

EEE
./node_modules/.bin/prettier --config prettier.config.mts --write .
`,
      description: `format all files with prettier`,
      confirm: false,
    },
    [`style:list`]: {
      command: `
set -e
./node_modules/.bin/prettier --config prettier.config.mts --list-different .
`,
      description: `list files which prettier would change`,
      confirm: false,
    },
    ...setup,
  };
};
