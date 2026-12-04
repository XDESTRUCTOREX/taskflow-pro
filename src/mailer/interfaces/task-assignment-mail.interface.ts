/** Datos que necesita la plantilla del correo de asignación de tarea (RF-02). */
export interface TaskAssignmentMailData {
  /** Email del desarrollador al que se asigna la tarea. */
  to: string;
  task: {
    id: number;
    title: string;
    description: string | null;
    status: string;
  };
  /** Nombre del proyecto al que pertenece la tarea. */
  projectName: string;
  /** Usuario (GERENTE) que creó o asignó la tarea. */
  assignedBy: { email: string };
}
