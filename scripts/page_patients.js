/**
 * Seite des Patienten-Trackers.
 */

document.getElementById("btnNewPatient").addEventListener("click", () => {
  const id = newPatient();
  loadPatients(id);
  openEditModal(id);
});

const showDismissedCheckbox = document.getElementById("showDismissedCheckbox");
showDismissedCheckbox.checked = localStorage.getItem("showDismissedPatients") !== "false";
showDismissedCheckbox.addEventListener("change", () => {
  localStorage.setItem("showDismissedPatients", showDismissedCheckbox.checked);
  loadPatients();
});

window.addEventListener("storage", (event) => {
  const keys = ["patients", "trupps", "rtms", "showDismissedPatients"];
  if (event.key === null || keys.includes(event.key)) loadPatients();
});

loadPatients();
startAssignmentReconciliation(1200);
