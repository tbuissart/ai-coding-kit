---
name: try-tool
description: Runs a time-boxed trial of a new AI tool, model, plugin or practice - what it should improve, how to measure it, when the trial ends - then writes the verdict. Use when someone wants to try or adopt something new in the way the team works, or when a trial reaches its end date.
argument-hint: <the tool or practice>
---

# Try a tool, then decide

The candidate: $ARGUMENTS

New tools come out every week. Without an end date a trial never ends, and the team pays for a tool nobody chose.

## Start a trial

1. **Read the source**: the official documentation and the release notes, with links and dates. Separate what the
   vendor claims from what someone measured.
2. **Check what it touches**: does it read the code, send it somewhere, need an account, cost money? Those are the
   developer's choices. Say what you found and wait for a yes before installing anything.
3. **Write `docs/trials/<date>-<tool>.md`**, with the developer:
   - the problem it should solve, seen in this project and not in a demo;
   - what you will count: bugs found that nothing else caught, false alarms, minutes saved or lost;
   - when it ends: a date or a number of pull requests, two weeks at most;
   - the result that makes you keep it. Set it now, before you like the tool.

## During the trial

Add one line to the file each time the tool is used: the date, what it gave, right or wrong. Count false alarms with
the same care as good finds.

## End it

On the end date, compare the counts with the result set at the start and suggest one of the two: **keep** or **drop**.
"Keep testing" is a drop. The developer decides. If the tool is dropped, remove it entirely (settings, dependencies,
instructions) and keep the file: it saves the next person from running the same trial.
