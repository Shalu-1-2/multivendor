// SweetAlert2 helpers. Poore project me alert/confirm ki jagah yahi use hoga.
import Swal from 'sweetalert2';

const PRIMARY = '#4f46e5';
const DANGER = '#dc2626';
const GREY = '#6b7280';

export function showSuccess(title, text) {
  return Swal.fire({
    icon: 'success',
    title,
    text,
    confirmButtonColor: PRIMARY,
  });
}

export function showError(text, title = 'Something went wrong') {
  return Swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonColor: PRIMARY,
  });
}

// Small popup in the corner, closes automatically
export function showToast(icon, title) {
  return Swal.fire({
    toast: true,
    position: 'top-end',
    icon,
    title,
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
  });
}

// Returns true if the user confirmed
export async function confirmAction({
  title,
  text,
  confirmText = 'Yes, continue',
  danger = false,
}) {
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

// Success popup with two buttons. Returns true if the main button was clicked
export async function showSuccessChoice({ title, text, confirmText, cancelText }) {
  const result = await Swal.fire({
    icon: 'success',
    title,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: PRIMARY,
    cancelButtonColor: GREY,
    reverseButtons: true,
  });

  return result.isConfirmed;
}

// Naya password poochta hai. Cancel par null deta hai.
// Text me dikhta hai taaki Super Admin use Admin ko bata sake.
export async function promptNewPassword(adminLabel) {
  const result = await Swal.fire({
    title: 'Reset password',
    text: `Enter a new password for ${adminLabel}.`,
    input: 'text',
    inputPlaceholder: 'Minimum 8 characters',
    inputAttributes: { autocapitalize: 'off', autocomplete: 'off', maxlength: 72 },
    showCancelButton: true,
    confirmButtonText: 'Reset Password',
    confirmButtonColor: PRIMARY,
    cancelButtonColor: GREY,
    reverseButtons: true,
    inputValidator: (value) => {
      if (!value || value.length < 8) return 'Password must be at least 8 characters';
      if (value.length > 72) return 'Password is too long';
      return undefined;
    },
  });

  return result.isConfirmed ? result.value : null;
}
