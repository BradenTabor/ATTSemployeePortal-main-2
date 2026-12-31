<!-- project-swarm:start -->
## Project Swarm

Any agent may orchestrate this project. Read `/Users/bean/.project-swarm/current/skills/project-swarm/SKILL.md`, then `/Users/bean/.project-swarm/docs/kickoff.md` and `coordination/ORCHESTRATOR.md` before dispatching work.
Use `/Users/bean/.project-swarm/current/tools/swarm.mjs` wherever the skill says `{{SWARM_RUNNER}}`; pass `--root` with this project's absolute path for project commands. Never pass `--root` to `update` or `version`.
At session start, run `swarm brief` and continue from its next actions. `coordination/HANDOFF.md` is generated from the project journal after every command, so do not edit it by hand; record decisions with `swarm note "text"`, and use `swarm handoff --to <agent>` to hand the project to another agent.
Maintain `coordination/TASK.md`. Ask which providers may receive project code and the spend ceiling before model calls. Never include secrets in worker context or commit `.swarm/`. Never stop a process by a loose pattern (`pkill -f`, `killall`): stop only a process you started, by its id.
<!-- project-swarm:end -->

<!-- swarm:keep-lanes-busy:start -->
## Keep the lanes busy (swarm rule)

Never leave swarm lanes idle while ready tickets exist.
When a run or wave finishes, start the next ready tickets with `swarm go --scope` (or let swarm autopilot do it).
Queue work through swarm jobs, not by hand.
A pending approval blocks only the tickets whose files it names — keep every other ready ticket running.
Never wait for the owner on work that is already approved.
Never merge, deploy, raise a cap, or override without the owner.
<!-- swarm:keep-lanes-busy:end -->