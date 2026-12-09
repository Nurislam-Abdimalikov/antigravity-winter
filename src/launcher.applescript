set d to (POSIX path of (path to home folder)) & ".antigravity-winter/launch.sh"
set appState to do shell script quoted form of d & " status"
if appState is "running-plain" then
	display dialog "Antigravity уже открыт без зимней темы. Перезапустить его со снегом?" buttons {"Отмена", "Перезапустить"} default button "Перезапустить" cancel button "Отмена" with title "Antigravity Winter"
end if
do shell script quoted form of d & " start > /dev/null 2>&1 &"
