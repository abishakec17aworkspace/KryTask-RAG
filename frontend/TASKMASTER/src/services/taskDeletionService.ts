
import * as SecureStore from "expo-secure-store";

import  API_BASE_URL  from "@/services/api";


export interface DeleteTaskResponse {
    success: boolean;
    message: string;
    task_id: string;
}


// ==========================================
// DELETE TASK FROM BACKEND
// ==========================================

export async function deleteTaskFromBackend(
    taskId: string
): Promise<DeleteTaskResponse> {

    if (!taskId) {
        throw new Error("Task ID is required");
    }

    const token = await SecureStore.getItemAsync(
        "access_token"
    );

    if (!token) {
        throw new Error("Authentication required");
    }

    const response = await fetch(
        `${API_BASE_URL}/tasks/${encodeURIComponent(taskId)}`,
        {
            method: "DELETE",

            headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/json",
            },
        }
    );

    if (response.status === 404) {
        // Already absent on the backend.
        return {
            success: true,
            message: "Task already deleted",
            task_id: taskId,
        };
    }

    if (!response.ok) {

        const errorData = await response.json().catch(
            () => null
        );

        throw new Error(
            errorData?.detail ||
            `Task deletion failed (${response.status})`
        );
    }

    const result = await response.json();

    return {
        success: true,
        message: result.message,
        task_id: result.task_id,
    };
}
