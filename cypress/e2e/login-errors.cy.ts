/// <reference types="cypress" />

// TC-E2E-02: cazuri de autentificare eșuată pe pagina /login.
// Răspunsurile API sunt simulate cu cy.intercept, deci testele nu depind de datele din BD.
const LOGIN = "**/api/v1/auth/login";

function completeaza(email: string, parola: string) {
  if (email) cy.get("#email").type(email);
  if (parola) cy.get("#password").type(parola, { log: false });
  cy.get('button[type="submit"]').click();
}

describe("TC-E2E-02: Login greșit", () => {
  beforeEach(() => {
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
    cy.visit("/login");
  });

  it("formular gol: afișează ambele erori de validare și nu trimite cererea", () => {
    cy.intercept("POST", LOGIN, cy.spy().as("cerereLogin"));
    cy.get('button[type="submit"]').click();
    cy.contains("Introdu adresa de email instituțională").should("be.visible");
    cy.contains("Introdu parola").should("be.visible");
    cy.get("@cerereLogin").should("not.have.been.called");
  });

  it("email fără parolă: cere parola", () => {
    completeaza("student@student.usv.ro", "");
    cy.contains("Introdu parola").should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });

  it("parolă fără email: cere emailul", () => {
    completeaza("", "oparola");
    cy.contains("Introdu adresa de email instituțională").should("be.visible");
  });

  it("email cu format invalid nu este trimis la server", () => {
    cy.intercept("POST", LOGIN, cy.spy().as("cerereLogin"));
    cy.get("#email").invoke("attr", "type", "text"); // ocolim validarea nativă a browserului
    completeaza("nu-este-email", "oparola");
    cy.location("pathname").should("eq", "/login");
    cy.get("@cerereLogin").should("not.have.been.called");
  });

  it("parolă greșită: afișează mesajul de eroare și rămâne pe /login", () => {
    cy.intercept("POST", LOGIN, {
      statusCode: 401,
      body: { detail: "Email sau parola gresita" },
    }).as("login");
    completeaza("student@student.usv.ro", "parola-gresita");
    cy.wait("@login");
    cy.get('[role="alert"]').should("be.visible").and("contain.text", "incorect");
    cy.location("pathname").should("eq", "/login");
    cy.window().its("localStorage.usv_token").should("be.undefined");
  });

  it("email inexistent: același mesaj ca la parola greșită", () => {
    cy.intercept("POST", LOGIN, {
      statusCode: 401,
      body: { detail: "Email sau parola gresita" },
    }).as("login");
    completeaza("nimeni@student.usv.ro", "orice123");
    cy.wait("@login");
    cy.get('[role="alert"]').should("contain.text", "incorect");
  });

  it("cont blocat (403): afișează mesajul despre neprezentări", () => {
    cy.intercept("POST", LOGIN, {
      statusCode: 403,
      body: { detail: "Contul este blocat din cauza neprezentarilor" },
    }).as("login");
    completeaza("blocat@student.usv.ro", "student123");
    cy.wait("@login");
    cy.get('[role="alert"]').should("contain.text", "blocat");
    cy.location("pathname").should("eq", "/login");
  });

  it("eroare de server (500): rămâne pe /login cu mesaj de eroare", () => {
    cy.intercept("POST", LOGIN, { statusCode: 500, body: {} }).as("login");
    completeaza("student@student.usv.ro", "student123");
    cy.wait("@login");
    cy.get('[role="alert"]').should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });

  it("server indisponibil (rețea căzută): afișează o eroare", () => {
    cy.intercept("POST", LOGIN, { forceNetworkError: true }).as("login");
    completeaza("student@student.usv.ro", "student123");
    cy.get('[role="alert"]').should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });

  it("butonul este dezactivat cât timp se verifică datele", () => {
    cy.intercept("POST", LOGIN, {
      delay: 1000,
      statusCode: 401,
      body: { detail: "Email sau parola gresita" },
    }).as("login");
    completeaza("student@student.usv.ro", "gresit");
    cy.get('button[type="submit"]').should("be.disabled").and("contain.text", "Se verifică");
    cy.wait("@login");
    cy.get('button[type="submit"]').should("not.be.disabled");
  });

  it("după o eroare, o nouă încercare reușită șterge mesajul", () => {
    cy.intercept("POST", LOGIN, {
      statusCode: 401,
      body: { detail: "Email sau parola gresita" },
    }).as("gresit");
    completeaza("student@student.usv.ro", "gresit");
    cy.wait("@gresit");
    cy.get('[role="alert"]').should("be.visible");

    cy.intercept("POST", LOGIN, { statusCode: 200, body: { access_token: "t", token_type: "bearer" } });
    cy.intercept("GET", "**/api/v1/users/me", {
      body: { id: 1, email: "student@student.usv.ro", fullName: "Test Student", role: "student" },
    });
    cy.get("#password").clear().type("student123", { log: false });
    cy.get('button[type="submit"]').click();
    cy.location("pathname").should("not.eq", "/login");
  });

  it("butonul ochi arată și ascunde parola", () => {
    cy.get("#password").type("secret").should("have.attr", "type", "password");
    cy.get('button[aria-label="Arată parola"]').click();
    cy.get("#password").should("have.attr", "type", "text");
    cy.get('button[aria-label="Ascunde parola"]').click();
    cy.get("#password").should("have.attr", "type", "password");
  });

  it("?expirat=1 afișează avertizarea de sesiune expirată", () => {
    cy.visit("/login?expirat=1");
    cy.contains("Sesiunea ta a expirat").should("be.visible");
  });

  it("pagina protejată fără login redirecționează la /login", () => {
    cy.visit("/rezervarile-mele");
    cy.location("pathname").should("eq", "/login");
  });

  it("/admin fără login redirecționează la /login", () => {
    cy.visit("/admin");
    cy.location("pathname").should("eq", "/login");
  });
});
