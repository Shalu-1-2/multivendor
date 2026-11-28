// SweetAlert2 helpers. alert/confirm ki jagah yahi use hoga.
import Swal from 'sweetalert2';

const PRIMARY = '#6d28d9';
const DANGER = '#dc2626';
const GREY = '#6b7280';

export function showError(text, title = 'Something went wrong') {
  return Swal.fire({ icon: 'error', title, text, confirmButtonColor: PRIMARY });
}

export function showInfo(text, title = 'Notice') {
  return Swal.fire({ icon: 'info', title, text, confirmButtonColor: PRIMARY });
}

export function showSuccess(title, text) {
  return Swal.fire({ icon: 'success', title, text, confirmButtonColor: PRIMARY });
}

export function showToast(icon, title) {
  return Swal.fire({
    toast: true,
    position: 'top',
    icon,
    title,
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
  });
}

// Returns true if the user confirmed
export async function confirmAction({ title, text, confirmText = 'Yes, continue', danger = false }) {
  const result = await Swal.fire({
    icon: 'warning',
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    confirmButtonColor: danger ? DANGER : PRIMARY,
    cancelButtonColor: GREY,
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
}

// Reject ki wajah poochta hai (khali chhod sakte hain). Cancel par null deta hai.
export async function promptReason({ title, text, confirmText = 'Submit' }) {
  const result = await Swal.fire({
    icon: 'warning',
    title,
    text,
    input: 'textarea',
    inputPlaceholder: 'Reason (optional)',
    inputAttributes: { maxlength: 255 },
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    confirmButtonColor: DANGER,
    cancelButtonColor: GREY,
    reverseButtons: true,
  });

  return result.isConfirmed ? String(result.value || '').trim() : null;
}
