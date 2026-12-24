/* Recordatorio de Solicitadas a todos los usuarios: a las 11, el último día
   de marzo, mayo, julio, septiembre y noviembre. */

import cron from "node-cron";
import { sendSolicitadaReminders } from "../helpers/solicitadaEmails.js";

const LAST_DAYS = [
  { schedule: "0 11 31 3 *", month: 2 },
  { schedule: "0 11 31 5 *", month: 4 },
  { schedule: "0 11 31 7 *", month: 6 },
  { schedule: "0 11 30 9 *", month: 8 },
  { schedule: "0 11 30 11 *", month: 10 },
];

export const startSolicitadaReminders = () => {
  // En desarrollo no: le escribiría de verdad a todos los usuarios de la base
  if (process.env.npm_lifecycle_event === "dev") return;

  LAST_DAYS.forEach(({ schedule, month }) => {
    cron.schedule(
      schedule,
      () => {
        sendSolicitadaReminders(month).catch((error) =>
          console.error("Falló el recordatorio de solicitadas:", error),
        );
      },
      { timezone: "America/Argentina/Buenos_Aires" },
    );
  });
};
