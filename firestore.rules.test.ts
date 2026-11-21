/**
 * Security rules verification specification (Dirty Dozen) for Tarbiya Esselima.
 * Reference test suite documenting expected PERMISSION_DENIED outcomes.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Shadow field role injection on /users/{uid}',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidUserProfile enforces keys().hasOnly without role.',
  },
  {
    id: 2,
    name: 'Self-promotion on /admins/{uid}',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only existing admin or bootstrapped admin can create /admins.',
  },
  {
    id: 3,
    name: 'Self-promotion on /teachers/{uid}',
    collection: 'teachers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only isAdmin() can create /teachers.',
  },
  {
    id: 4,
    name: 'Pre-approved teacher request spoofing',
    collection: 'teacher_requests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'status must equal en_attente on create.',
  },
  {
    id: 5,
    name: 'Unverified email write attempt',
    collection: 'eleves',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerified() requires email_verified == true.',
  },
  {
    id: 6,
    name: 'Parent attempting to create student',
    collection: 'eleves',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only isStaff() can create /eleves.',
  },
  {
    id: 7,
    name: 'Invalid class code outside 1AF-6AF',
    collection: 'eleves',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidClasse restricts classe to 1AF..6AF.',
  },
  {
    id: 8,
    name: 'Oversized or invalid document ID poisoning',
    collection: 'eleves',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 9,
    name: 'Orphaned suivi with nonexistent eleveId',
    collection: 'suivis',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'exists(/eleves/$(incoming().eleveId)) must be true.',
  },
  {
    id: 10,
    name: 'Client-forged createdAt timestamp',
    collection: 'suivis',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt == request.time is strictly enforced.',
  },
  {
    id: 11,
    name: 'Parent altering attendance type or justifie boolean',
    collection: 'suivis',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Parent update branch allows only justificationParent, statutJustification, updatedAt.',
  },
  {
    id: 12,
    name: 'Non-admin listing /users PII collection',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list on /users requires isAdmin().',
  },
];
