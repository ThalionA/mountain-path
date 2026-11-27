---
title: Why consistency wins
description: An interactive toy of stimulus, fatigue, supercompensation and decay — and what it says about missing sessions, spacing them, and doing too much.
tags: [side-project, training, tool]
---

Training is two things happening at once: you get fitter slowly and tired quickly. Nearly everything coaches say about consistency falls out of that one asymmetry, so I built a small simulation of it that you can push around.

It walks through the mechanism a step at a time — one session, then two, then a year of them — and ends with a sandbox where you set the weeks, the frequency, the load, how fast you ramp it, how many sessions you miss and whether you miss them in ones or in fortnights.

I expected it to show that consistency compounds. It says something narrower, and I think more useful:

- **Consistency buys you a floor, not a ceiling.** Two athletes miss the same fifth of their sessions. Scattered, 42.6 % of their training turns into fitness; taken in six-week holes, 38.8 % — nine per cent less fitness out of identical work. And the floor, the worst shape either is in all year, falls from 47 to 20.
- **Where you stand in December tells you almost nothing.** That number moves around non-monotonically: the athlete with the longest layoffs can post the best one, because December catches them climbing steeply out of a hole. I headlined it in the first version of this and it was measuring the calendar, not the training.
- **The floor is the part you actually use.** A year-end peak is a number. The trough is the fortnight the weather came good, or the trip booked eight months ago.
- **Missing sessions is not the dangerous failure.** Missing one in five costs about 8 %. Ramping 25 % a week for twelve weeks costs 41 %, does four times the work to do it, wastes 87 % of the load, and collects an injury in most blocks.

The page carries its own model in the open, including the table of coaching facts it was checked against and a plain list of what it cannot know — which is most things, including what kind of training you did.

<p style="margin:1.4rem 0"><a href="/side-projects/consistency/sim.htm" style="display:inline-block;padding:.7rem 1.2rem;border-radius:10px;background:var(--secondary);color:var(--light);font-weight:600;text-decoration:none">Open the simulation →</a></p>

<p style="font-size:.9em;opacity:.75">Opens as its own full-width page. Everything runs in your browser; there is nothing to load and nothing to send.</p>

Companion to [[training/consistency|Consistency]], which makes the same case in words.
