import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countCompletedMealDays, decodeCareRecord, normalizeCarePayload, updateCarePayload } from '../src/domain/careRecords.ts';

const createdAt = '2026-11-10T12:00:00.000Z';
const patient = {
  kind: 'patients', id: 'patient-1', patientId: 'patient-1', patientEmail: 'paciente@example.com', createdAt,
  payload: JSON.stringify({ id: 'legacy', birthDate: '1990-05-04', goal: 'Mejorar hábitos', heightCm: 171 }),
};

test('ambas plataformas leen expedientes guardados con nombres históricos', () => {
  assert.deepEqual(decodeCareRecord(patient), {
    id: patient.id, email: patient.patientEmail, dateOfBirth: '1990-05-04', objective: 'Mejorar hábitos', heightCm: 171, createdAt,
  });
});

test('una edición parcial conserva fecha, vínculo, objetivo y campos existentes', () => {
  assert.deepEqual(updateCarePayload(patient, { heightCm: 172, id: 'otro', createdAt: 'otra fecha' }), {
    id: patient.id, email: patient.patientEmail, dateOfBirth: '1990-05-04', objective: 'Mejorar hábitos', heightCm: 172, createdAt,
  });
  assert.throws(() => updateCarePayload(patient, { email: 'otro@example.com' }), /vincula/);
  const plan = { ...patient, kind: 'plans', payload: JSON.stringify({ planMonth: '2026-11', title: 'Plan', clinicalGuidance: { recommendations: ['Ejemplo'] } }) };
  assert.throws(() => updateCarePayload(plan, { patientId: 'otro' }), /expediente/);
  assert.throws(() => updateCarePayload(plan, { planMonth: '2026-12' }), /mes/);
  assert.deepEqual(updateCarePayload(plan, { title: 'Menú editado' }).clinicalGuidance, { recommendations: ['Ejemplo'] });
});

test('los formatos de citas y fotografías anteriores se ajustan al contrato compartido', () => {
  const appointment = normalizeCarePayload('consultations', { name: 'Prueba', date: '2026-11-30', time: '15:30', reason: 'Control' });
  assert.deepEqual(appointment, { patientName: 'Prueba', date: '2026-11-30T15:30', notes: 'Control' });
  assert.equal(normalizeCarePayload('photos', { uri: 'data:image/png;base64,cG5n' }).image, 'data:image/png;base64,cG5n');
  assert.equal(normalizeCarePayload('photos', { uri: 'blob:http://localhost:8081/no-disponible' }).image, undefined);
});

test('la meta semanal cuenta cada día completo una sola vez en ambas plataformas', () => {
  const habits = [
    { date: '2026-12-03', mealCount: 2, completed: ['desayuno', 'almuerzo'] },
    { date: '2026-12-03', mealCount: 1, completed: ['cena'] },
    { date: '2026-12-02', mealCount: 2, completed: ['desayuno', 'desayuno'] },
    { date: '2026-12-01', mealCount: 1 },
    { date: '2026-11-28', mealCount: 0, completed: [] },
    { date: '2026-11-27', mealCount: 1, completed: ['desayuno'] },
    { date: '2026-11-26', mealCount: 1, completed: ['desayuno'] },
    { date: '2026-12-04', mealCount: 1, completed: ['desayuno'] },
  ];
  assert.equal(countCompletedMealDays(habits, new Date(2026, 11, 3, 12)), 2);
});
