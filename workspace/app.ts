// Sample "project" file used as input for the agent demo.
// The agent reads this directory and writes a SUMMARY.md / SUMMARY.html for it.

export interface Task {
  id: string;
  title: string;
  done: boolean;
}

const tasks: Task[] = [];

export function addTask(title: string): Task {
  const task: Task = { id: crypto.randomUUID(), title, done: false };
  tasks.push(task);
  return task;
}

export function completeTask(id: string): void {
  const task = tasks.find((t) => t.id === id);
  if (task) task.done = true;
}

export function pendingTasks(): Task[] {
  return tasks.filter((t) => !t.done);
}
