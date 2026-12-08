# Bitty

**Small problems, small solutions.**

Bitty is a floating desktop task widget with a pixel robot buddy. It sits on top of your other windows, stays out of the way, and keeps your open tasks one click away.

## Features

- **Click Bitty** to open a small popup with your open tasks, overdue first.
- **Add a task with +**: enter the task, who asked, and a due date.
- **Tick a task** to strike it through and mark it done.
- **Double-click Bitty** to open the full app, with three views:
  - **Board:** To Do, In Progress, Waiting and Done columns. Drag cards between them.
  - **List:** every task, sortable by due date or status, with search.
  - **Weekly:** this week's tasks by day, overdue in red, with previous and next week.
- Drag Bitty anywhere on screen. Tasks are saved to a local JSON file, and the widget and full app stay in sync.

## Run it

Requires [Node.js](https://nodejs.org/).

```sh
npm install
npm start
```

## Tech stack

- Electron
- Plain HTML, CSS and JavaScript (no framework)
- Local JSON file for storage

## Roadmap

- Reminders
- Monthly overview
- Notes on tasks
