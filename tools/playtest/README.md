# Simulated players

AI players who each work on one part of the game, to show where real players would stall or lose interest.
They find confusing steps and bugs. They can't say whether the game is fun.

To run one (with `npm run dev` going):

1. `node tools/playtest/player.cjs first_sale 7101` (mission ids are in `missions.json`; add `phone` for a phone screen).
2. Hand a small AI model the mission it prints, and the commands below.
3. Check every finding by hand before passing it on: many are false alarms.

Commands (`sh tools/playtest/p 7101 <command>`): `look`, `tap X Y`, `doubletap X Y`, `wait SECONDS`,
`drag X1 Y1 X2 Y2`, `hold X Y SECONDS`, `wheel 300`, `key Escape`, `reload`.
Each answer lists the words and buttons on screen and saves a picture. The game clock only runs during a command.
Nothing leaves the machine, so the feedback beetle can't send.

Money and balance are not tested here: players don't get far enough. Use a money simulation for that.
