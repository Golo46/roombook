import { useCallback, useLayoutEffect, useRef, type FormEvent } from 'react';
import { ApiError, showError } from './api';

const fieldAliases: Record<string, string> = { gross_cents: 'gross', partial_cents: 'partial', full_cents: 'full' };

function isFormField(field: unknown): field is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  return field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement;
}

function formValues(form: HTMLFormElement) {
  return JSON.stringify(Array.from(new FormData(form), ([name, value]) => [
    name, typeof value === 'string' ? value : value.name
      ? [value.name, value.size, value.lastModified]
      : null,
  ]));
}

// Fehlermeldung der API an das betroffene Eingabefeld hängen (B-002 #41: aus showFailure ausgelagert).
function inlineFeedback(form: HTMLFormElement, control: HTMLElement, name: string, message: string) {
  const previous = control.nextElementSibling;
  const feedback = previous?.hasAttribute('data-api-field-error') ? previous : document.createElement('span');
  const id = form.id + '-' + name + '-error';
  feedback.id = id;
  feedback.className = 'error';
  feedback.setAttribute('data-api-field-error', '');
  feedback.textContent = message;
  if (!feedback.parentElement) {
    control.after(feedback);
    control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  }
}

function markField(form: HTMLFormElement, field: string, message: string) {
  const name = Object.hasOwn(fieldAliases, field) ? fieldAliases[field] : field;
  const control = form.elements.namedItem(name);
  if (!isFormField(control)) return;
  if (control.closest('label') && form.hasAttribute('data-inline-errors')) inlineFeedback(form, control, name, message);
  control.setCustomValidity(message);
  control.setAttribute('aria-invalid', 'true');
  control.setAttribute('data-api-invalid', '');
}

export function useTrackedForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef<{ form: HTMLFormElement; values: string } | null>(null);

  function updateDirty(event?: FormEvent<HTMLFormElement>) {
    const form = formRef.current;
    if (!form) return;
    const changed = event?.target;
    if (isFormField(changed) && changed.hasAttribute('data-api-invalid')) {
      const feedback = changed.nextElementSibling;
      if (feedback?.hasAttribute('data-api-field-error')) {
        const descriptions = (changed.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== feedback.id);
        if (descriptions.length) changed.setAttribute('aria-describedby', descriptions.join(' '));
        else changed.removeAttribute('aria-describedby');
        feedback.remove();
      }
      changed.setCustomValidity('');
      changed.removeAttribute('aria-invalid');
      changed.removeAttribute('data-api-invalid');
    }
    const values = formValues(form);
    if (baseline.current?.form !== form) baseline.current = { form, values };
    form.toggleAttribute('data-unsaved', values !== baseline.current.values);
  }

  useLayoutEffect(updateDirty);

  function saved() {
    const form = formRef.current;
    if (!form) return;
    baseline.current = { form, values: formValues(form) };
    form.removeAttribute('data-unsaved');
  }

  function begin() {
    const form = formRef.current;
    if (!form || form.hasAttribute('data-submitting')) return false;
    form.setAttribute('data-submitting', '');
    return true;
  }

  function finish() {
    formRef.current?.removeAttribute('data-submitting');
  }

  function showFailure(error: unknown) {
    const form = formRef.current;
    if (form && error instanceof ApiError && error.fields.length) {
      for (const { field, message } of error.fields) markField(form, field, message);
      form.reportValidity();
    }
    return showError(error);
  }

  return { formRef, updateDirty, saved, begin, finish, showFailure };
}

export function hasUnsavedChanges() {
  return document.querySelector('form[data-unsaved]') !== null;
}

export function focusFirstField(form: HTMLFormElement | null) {
  form?.querySelector<HTMLElement>('input:not([readonly]), select, textarea')?.focus();
}

export function confirmDiscard(form?: HTMLFormElement | null) {
  if (form ? form.hasAttribute('data-submitting') : document.querySelector('form[data-submitting]')) return false;
  const dirty = form ? form.hasAttribute('data-unsaved') : hasUnsavedChanges();
  return !dirty || window.confirm(
    'Ungespeicherte Änderungen verwerfen? Wähle Abbrechen, um die Bearbeitung fortzusetzen oder zu speichern.',
  );
}

/** Fehler anzeigen, außer bei abgelaufener Sitzung (die beendet der API-Client selbst). */
export function useFailureHandler(setError: (message: string) => void) {
  return useCallback((failure: unknown) => {
    // The API client invalidates the session only for the generation that made the request.
    if (!(failure instanceof ApiError && failure.status === 401)) setError(showError(failure));
  }, [setError]);
}
