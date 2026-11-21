# Spécification de Sécurité Firestore — École Tarbiya Esselima

## 1. Invariants de Données
1. **Isolation des rôles (Anti-Escalade)** : Aucun utilisateur ne peut modifier ou auto-attribuer un rôle administrateur ou enseignant dans `/users/{userId}`, `/admins/{adminId}` ou `/teachers/{teacherId}`. Seul l'administrateur vérifié (`ibrajem1972@gmail.com` ou membre de `/admins`) peut habiliter des enseignants ou administrateurs.
2. **Intégrité Référentielle des Suivis** : Un document `/suivis/{suiviId}` ne peut être créé que si `/eleves/{eleveId}` existe (`exists()`), et par un membre du personnel (`isStaff()`).
3. **Isolation PII & Parentale** : Les parents authentifiés ne peuvent consulter (`get` / `list`) que les fiches élèves et suivis où `parentEmail == request.auth.token.email` (avec `email_verified == true`).
4. **Intégrité Temporelle & Immutabilité** : `createdAt` et `createdBy` / `enregistreParUid` sont immuables après création. `createdAt` et `updatedAt` doivent égaler `request.time`.
5. **Mises à jour orientées Actions** : Les parents ne peuvent mettre à jour sur `/suivis/{suiviId}` que `justificationParent`, `statutJustification` (vers `'en_attente'`), et `updatedAt`, tant que le suivi n'est pas déjà validé.

## 2. Les 12 Payloads Malveillants ("Dirty Dozen")
1. **Shadow Field sur `/users/{uid}`** : `{ uid, displayName, email, role: "admin", createdAt, updatedAt }` -> Refusé (`hasOnly`).
2. **Auto-promotion `/admins/{uid}`** : Un non-admin tente `create` sur `/admins/{uid}` -> Refusé (`isAdmin()`).
3. **Auto-promotion `/teachers/{uid}`** : Un utilisateur tente `create` sur `/teachers/{uid}` -> Refusé (`isAdmin()`).
4. **Demande d'accès falsifiée `/teacher_requests/{uid}`** : Création avec `status: "approuve"` au lieu de `"en_attente"` -> Refusé.
5. **Email non vérifié (Spoofing)** : Utilisateur avec `email_verified: false` tentant d'écrire ou lire -> Refusé.
6. **Création d'élève par un parent** : Un parent tente `create` sur `/eleves/{id}` -> Refusé (`isStaff()`).
7. **Classe invalide sur `/eleves/{id}`** : `classe: "Terminale"` hors `['1AF','2AF','3AF','4AF','5AF','6AF']` -> Refusé.
8. **ID empoisonné (1.5KB)** : Document ID contenant des caractères spéciaux ou >128 caractères -> Refusé (`isValidId`).
9. **Suivi orphelin** : Création d'un `/suivis/{id}` avec un `eleveId` inexistant -> Refusé (`exists()`).
10. **Horodatage client falsifié** : `createdAt` antérieur à `request.time` -> Refusé (`== request.time`).
11. **Parent modifiant le statut d'absence** : Parent tentant de changer `type` de `'absent'` à `'present'` ou `justifie: true` -> Refusé (`affectedKeys().hasOnly(...)`).
12. **Liste non filtrée sur `/users`** : Un utilisateur tente `list` sur `/users` -> Refusé (`isAdmin()`).
