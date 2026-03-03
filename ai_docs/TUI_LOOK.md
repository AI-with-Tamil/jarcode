# Jarcode TUI Look

This document defines the intended look of the Jarcode terminal UI.
It is the visual target for the TUI.

This is intentionally simple.
The UI should feel like a plain, focused terminal workspace.

---

## Core Frame

The terminal should look like this:

```text
Cli: jarcode

===================================================
Jarcode: Model: -----, Tools: ------, others: ----
===================================================

...assistant thinking / streaming / tool activity...
...user prompts and agent responses appear here...

---------------------------------------------------
jarcode>
---------------------------------------------------
(directory) [ ---- ] [ ---- ]
```

This is the whole idea.

There are five visible parts:

1. CLI title line
2. top information band
3. transcript area
4. fixed bottom input box
5. tiny final status row

---

## 1. CLI Title Line

At the very top:

```text
Cli: jarcode
```

Purpose:
- identify the app clearly
- stay very small
- feel like terminal context, not decoration

Rules:
- one line only
- always visible
- plain text is fine

---

## 2. Top Information Band

Below the title line:

```text
===================================================
Jarcode: Model: -----, Tools: ------, others: ----
===================================================
```

Purpose:
- show high-level session information
- stay fixed
- create a clear top frame for the workspace

Contents can include:
- current model
- tool count or tool summary
- provider or mode
- other compact session metadata

Rules:
- exactly one content line between two divider lines
- fixed at the top
- should not grow taller
- should stay simple and readable

---

## 3. Transcript Area

This is the main body of the terminal.

Everything important happens here:
- startup face or intro state
- user prompts
- assistant responses
- thinking state
- tool events
- approval blocks
- tool results
- errors

### Behavior

- content streams here
- content grows upward from the input box
- newest visible activity stays closest to the input box
- older content scrolls off above

### Start state

Before the first user input:
- the main area can show the startup face
- the startup face should live in the transcript area itself
- the input box is still fixed at the bottom

### Active state

After the first user prompt:
- the transcript becomes the working area
- the assistant response streams above the input box
- tool activity also appears above the input box

### Visual rule

Do not over-design this area.

It should feel like:
- terminal output
- readable
- structured
- calm

Not like:
- a web app
- cards everywhere
- chat bubbles

---

## 4. Fixed Bottom Input Box

This is the most important part of the layout.

The input area must always stay pinned at the bottom.

It is exactly three lines:

```text
---------------------------------------------------
jarcode>
---------------------------------------------------
```

The user types on the middle line.

### Rules

- always fixed at the bottom
- never moves upward while content streams
- the editable cursor always stays here
- assistant output never appears inside this box
- only user typing happens here

### Streaming behavior

When the user submits a prompt:
- the prompt is added to the transcript area above
- the input box remains in place
- assistant thinking and response stream above it

This is the core behavior:

- input stays fixed
- response appears above

### Approval behavior

Approvals should reuse the same input box:

```text
---------------------------------------------------
approve>
---------------------------------------------------
```

Approval details themselves should appear in the transcript area above.

---

## 5. Final Status Row

Below the input box:

```text
(directory) [ ---- ] [ ---- ]
```

Purpose:
- show tiny low-priority context
- keep the main UI clean

Possible contents:
- current directory
- approval mode
- model/provider shortcut
- small action hints

Rules:
- one line only
- very compact
- less important than transcript and input

---

## Layout Behavior Summary

### Before first prompt

The layout is:

1. `Cli: jarcode`
2. top info band
3. start face in transcript area
4. fixed bottom input box
5. final status row

### After first prompt

The layout is still the same.
Only the transcript area changes.

Flow:

1. user types in bottom input box
2. user prompt is moved into transcript area
3. assistant thinking appears above input box
4. assistant response streams above input box
5. tool events appear above input box
6. input box remains fixed

### Core interaction rule

The bottom input box never moves.
The conversation always happens above it.

---

## Visual Tone

The interface should be:

- plain
- terminal-native
- structured
- low-noise
- readable

Use:
- divider lines
- simple spacing
- restrained color

Avoid:
- oversized cards
- multiple competing panels
- decorative UI chrome
- floating composer areas

---

## What Matters Most

If anything conflicts with styling details, keep these rules:

1. The input area is fixed at the bottom.
2. The user types only inside the middle line of the input box.
3. All assistant activity streams above the input box.
4. The start face lives in the transcript area before the first prompt.
5. The overall UI stays plain and structured.
