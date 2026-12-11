/// <reference types="cypress" />

// TC-E2E-02: înregistrare cont nou de student – validări formular → creare cont → profil →
// acces pe roluri → deconectare → email duplicat respins.
// Precondiții: backend pornit (proxy /api → localhost:8210), frontend pornit pe localhost:8200.
describe("TC-E2E-02: Înregistrare cont nou de student", () => {
  // email unic la fiecare rulare, ca testul să poată fi repetat pe aceeași bază de date
  const email = `cypress.${Date.now()}@student.usv.ro`;
  const numeComplet = "Test Cypress Inregistrare";
  const parola = "Cypress123!";

  // Formularul își dezactivează câmpurile cât timp validează / trimite datele,
  // așa că fiecare câmp este așteptat să fie din nou activ înainte de a scrie în el.
  const campActiv = (selector: string) => cy.get(selector).should("not.be.disabled");

  const completeazaFormular = (date: {
    nume?: string;
    email?: string;
    parola?: string;
    confirmare?: string;
    acord?: boolean;
  }) => {
    if (date.nume) campActiv("#fullName").clear().type(date.nume);
    if (date.email) campActiv("#email").clear().type(date.email);
    if (date.parola) campActiv("#password").clear().type(date.parola, { log: false });
    if (date.confirmare) campActiv("#confirmPassword").clear().type(date.confirmare, { log: false });
    if (date.acord) campActiv("#agreeRegulations").click();
  };

  const trimite = () => cy.contains("button", "Creează cont").should("not.be.disabled").click();

  it("validează formularul de înregistrare fără să trimită date invalide la server", () => {
    cy.intercept("POST", "**/api/v1/auth/register", cy.spy().as("register"));
    cy.visit("/inregistrare");
    cy.contains("h1", "Creează cont nou").should("be.visible");

    // Pasul 1: formular gol
    trimite();
    cy.contains("Numele complet trebuie să aibă minim 3 caractere").should("be.visible");
    cy.contains("Formatul adresei de email este invalid").should("be.visible");
    cy.contains("Parola trebuie să conțină cel puțin 8 caractere").should("be.visible");
    cy.contains("Trebuie să fii de acord cu regulamentul bazei sportive").should("be.visible");

    // Pasul 2: email din afara domeniilor instituționale
    completeazaFormular({ nume: numeComplet, email: "test@gmail.com" });
    trimite();
    cy.contains("Sunt permise doar adrese instituționale (@student.usv.ro sau @usm.ro)").should(
      "be.visible"
    );

    // Pasul 3: rolul estimat apare în funcție de domeniu
    completeazaFormular({ email: "profesor.test@usm.ro" });
    cy.contains("Cadru didactic (fără limită lunară)").should("be.visible");
    completeazaFormular({ email });
    cy.contains("Student (limită de 3 rezervări / lună)").should("be.visible");

    // Pasul 4: parolă prea scurtă și parole care nu coincid
    completeazaFormular({ parola: "abc12", confirmare: "abc12" });
    trimite();
    cy.contains("Parola trebuie să conțină cel puțin 8 caractere").should("be.visible");
    completeazaFormular({ parola, confirmare: "AltaParola123!" });
    trimite();
    cy.contains("Parolele introduse nu coincid").should("be.visible");

    // Niciuna dintre încercări nu a ajuns la backend
    cy.get("@register").should("not.have.been.called");
    cy.location("pathname").should("eq", "/inregistrare");
  });

  it("creează contul, afișează profilul de student și protejează rutele după deconectare", () => {
    cy.intercept("POST", "**/api/v1/auth/register").as("register");
    cy.intercept("POST", "**/api/v1/auth/login").as("login");

    // Pasul 1: completare corectă și trimitere
    cy.visit("/inregistrare");
    completeazaFormular({ nume: numeComplet, email, parola, confirmare: parola, acord: true });
    trimite();

    // Pasul 2: contul e creat, utilizatorul e autentificat automat și părăsește pagina de înregistrare
    // (Register.tsx navighează la /facilitati, dar RequireGuest redirecționează primul la /)
    cy.wait("@register").its("response.statusCode").should("eq", 201);
    cy.wait("@login").its("response.statusCode").should("eq", 200);
    cy.location("pathname").should("not.eq", "/inregistrare");

    // Pasul 3: profilul arată datele contului nou și rolul de student
    cy.get('a[aria-label="Profilul meu"]:visible').first().click();
    cy.location("pathname").should("eq", "/profil");
    cy.contains("Profil utilizator").should("be.visible");
    cy.contains(numeComplet).should("be.visible");
    cy.contains(email).should("be.visible");
    cy.contains("Rol instituțional").parent().should("contain.text", "student");
    cy.contains("Stare cont").parent().should("contain.text", "Activ");

    // Pasul 4: un student nu are acces la panoul de administrare
    cy.visit("/admin");
    cy.location("pathname").should("eq", "/");

    // Pasul 5: deconectare din pagina de profil
    cy.visit("/profil");
    cy.get("main").contains("button", "Deconectare").click();

    // Pasul 6: după deconectare, rutele protejate trimit la login
    cy.visit("/profil");
    cy.location("pathname").should("eq", "/login");
    cy.visit("/rezervarile-mele");
    cy.location("pathname").should("eq", "/login");

    // Pasul 7: același email nu poate fi înregistrat a doua oară
    cy.visit("/inregistrare");
    completeazaFormular({ nume: numeComplet, email, parola, confirmare: parola, acord: true });
    trimite();
    cy.wait("@register").its("response.statusCode").should("eq", 409);
    cy.get('[role="alert"]')
      .should("be.visible")
      .and("contain.text", "Există deja un cont cu această adresă de email");
    cy.location("pathname").should("eq", "/inregistrare");
  });
});
