
_SHELL="$(ps "${$}" | grep "${$} " | grep -v grep | sed -rn "s/.*[-\/]+(bash|z?sh) .*/\1/p")"; # bash || sh || zsh
case ${_SHELL} in
  zsh)
    _DIR="$( cd "$( dirname "${(%):-%N}" )" && pwd -P )"
    ;;
  sh)
    _DIR="$( cd "$( dirname "${0}" )" && pwd -P )"
    ;;
  *)
    _DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd -P )"
    ;;
esac

cd "${_DIR}"

export NODE_OPTIONS=""

set -e

if [ ! -d "${_DIR}/node_modules" ]; then

  pnpm install
fi

source "${_DIR}/bash/colours.sh";

ENV=".env"

if [ ! -f "${ENV}" ]; then

    { red "${0} error: file >${ENV}< doesn't exist"; } 2>&3

    exit 1
fi

source "${ENV}"

source ".env.sh"

function _kill {

  echo "final cleanup: kill"

  ps aux | grep "_${FLAG}" | grep -v grep | awk '{print $2}' | xargs kill

  kill "${PID1}" 1> /dev/null 2> /dev/null || :

  kill "${PID2}" 1> /dev/null 2> /dev/null || :
}

_kill;

trap _kill EXIT;

node libs/preprocessor.js

pnpm run vendor

LOGFILE="${_DIR}/var/log.log"

rm -rf "${LOGFILE}"

# src/**/*.ts -> src/**/*.js on every change (each file transpiled individually, next to the original, no bundling)
# called directly through node (not "pnpm run transpile:watch") to have PID of the real process for _kill
node node_modules/typescript/bin/tsc -p tsconfig.build.json --watch --preserveWatchOutput 1> >(/bin/bash bash/dlogger.sh " " "tsc    " >> "${LOGFILE}") 2> >(/bin/bash bash/dlogger.sh e "tsc    " >> "${LOGFILE}") &
PID1="${!}"

WAITINGMESSAGE="Watching for file changes" # this text shows at the end of first tsc compilation

cat <<EEE


  Now let's wait for tsc to spit '${WAITINGMESSAGE}' message
  if it takes too long go and inspect 
    ${LOGFILE}


EEE

while [ "$(cat "${LOGFILE}" | grep "${WAITINGMESSAGE}")" = "" ]
do
  sleep 1;

  echo "================================ waiting for tsc to finish transpilation ================================" 1> >(/bin/bash bash/dlogger.sh " " "server " >> "${LOGFILE}") 
done

# /bin/bash "${_DIR}/bash/proc/run-with-flag-and-kill.sh" "2_${FLAG}" \
# node server.js --flag "3_${FLAG}" 2>&1 >> "${LOGFILE}" &
node server.js --flag "3_${FLAG}" 1> >(/bin/bash bash/dlogger.sh " " "server " >> "${LOGFILE}") 2> >(/bin/bash bash/dlogger.sh e "server " >> "${LOGFILE}") &
PID2="${!}"  

set -e

/bin/bash bash/proc/pid-is-running.sh ${PID1} "tsc process" 

/bin/bash bash/proc/pid-is-running.sh ${PID2} "server process" 

tail -n 10000 -f "${LOGFILE}"
