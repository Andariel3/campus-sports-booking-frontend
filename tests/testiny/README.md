# Teste manuale frontend (Testiny)

`testiny-frontend-test-cases.csv` conține cazurile de test manuale pentru frontend, gata de import în Testiny.

## Import în Testiny
1. Deschide proiectul în Testiny, apoi **Test Cases → Import → CSV**.
2. Încarcă `testiny-frontend-test-cases.csv` (UTF-8, separator virgulă).
3. Mapează coloanele: `Title` → Title, `Precondition` → Precondition, `Steps` → Steps, `Expected Result` → Expected result, `Priority` → Priority, `Folder` → Folder (subfolderele sunt separate prin `/`).
4. Confirmă importul, apoi creează un **Test Run** cu cazurile importate.

## Date de test
- Admin (Docker/Postgres cu seed): `admin@test.com` / `secret`
- Admin local (SQLite): creat cu `python -m app.scripts.create_admin <email> <parola> <prenume> <nume>`

## Teste automate noi (Cypress)
`testiny-e2e-login-admin.csv` conține cazurile automate TC-E2E-02 (login greșit, `cypress/e2e/login-errors.cy.ts`) și TC-E2E-03 (administrator, `cypress/e2e/admin.cy.ts`). Se importă la fel ca mai sus.
