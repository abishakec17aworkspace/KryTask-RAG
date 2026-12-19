from typing import List
from app.model.task import Task


class DocumentProcessor:

    def process_task(self, task: Task) -> str:

        content = f"""
Task Title: {task.title}

Description: {task.description or "No description"}

Category: {task.category or "Not specified"}

Priority: {task.priority}

Status: {task.status}

Task Date: {task.task_date}

Start Time: {task.start_time or "Not specified"}

End Time: {task.end_time or "Not specified"}
"""

        return content.strip()

    def process_tasks(
        self,
        tasks: List[Task]
    ) -> List[str]:

        return [
            self.process_task(task)
            for task in tasks
        ]