import { useLayoutEffect, useRef } from 'react';

function formValues(form: HTMLFormElement) {
  return JSON.stringify(Array.from(new FormData(form), ([name, value]) => [
    name, typeof value === 'string' ? value : value.name
      ? [value.name, value.size, value.lastModified]
      : null,
  ]));
}

export function useTrackedForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const baseline = useRef<{ form: HTMLFormElement; values: string } | null>(null);

  function updateDirty() {
    const form = formRef.current;
    if (!form) return;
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

  return { formRef, updateDirty, saved, begin, finish };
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
