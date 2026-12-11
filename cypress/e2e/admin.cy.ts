/// <reference types="cypress" />

// TC-E2E-03: cazuri pentru administrator (acces, lista utilizatori, deblocare).
// Sesiunea și răspunsurile API sunt simulate cu cy.intercept, independent de datele din BD.
const ADMIN = { id: 1, email: "admin@usv.ro", fullName: "Admin USV", role: "administrator" };
const STUDENT = { id: 2, email: "student@student.usv.ro", fullName: "Ion Popescu", role: "student" };

const UTILIZATORI = [
  { id: 4, email: "alt.admin@usv.ro", fullName: "Alt Admin", role: "administrator", isBlocked: false, noShowCount: 0 },
  { ...STUDENT, isBlocked: false, noShowCount: 0 },
  {
    id: 3,
    email: "blocat@student.usv.ro",
    fullName: "Maria Blocata",
    role: "student",
    isBlocked: true,
    noShowCount: 2,
  },
];

function logatCa(user: typeof ADMIN) {
  cy.intercept("GET", "**/api/v1/users/me", { body: user });
  cy.intercept("GET", "**/api/v1/users?*", { body: UTILIZATORI }).as("listaUtilizatori");
  cy.intercept("GET", "**/api/v1/users", { body: UTILIZATORI }).as("listaUtilizatori");
  cy.intercept("GET", "**/api/v1/resources*", { body: [] });
  cy.intercept("GET", "**/api/v1/reservations*", { body: [] });
  const seteaza = (win: Window) => {
    win.localStorage.setItem("usv_token", "token-test");
    win.localStorage.setItem("usv_user", JSON.stringify(user));
  };
  return seteaza;
}

function deschideTabUtilizatori() {
  cy.contains("button", "Utilizatori").click();
  cy.wait("@listaUtilizatori");
}

describe("TC-E2E-03: Administrator", () => {
  beforeEach(() => {
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
  });

  it("login ca admin redirecționează la /admin", () => {
    cy.intercept("POST", "**/api/v1/auth/login", {
      body: { access_token: "token-admin", token_type: "bearer" },
    }).as("login");
    logatCa(ADMIN);
    cy.visit("/login");
    cy.get("#email").type(ADMIN.email);
    cy.get("#password").type("admin123", { log: false });
    cy.get('button[type="submit"]').click();
    cy.wait("@login");
    cy.visit("/login"); // un admin logat nu mai poate vedea pagina de login
    cy.location("pathname").should("eq", "/admin");
  });

  it("butonul de acces rapid completează datele de admin", () => {
    cy.visit("/login");
    cy.contains("button", "Administrator").click();
    cy.get("#email").should("have.value", "admin@usv.ro");
    cy.get("#password").should("have.value", "admin123");
  });

  it("admin cu parolă greșită nu intră în panou", () => {
    cy.intercept("POST", "**/api/v1/auth/login", {
      statusCode: 401,
      body: { detail: "Email sau parola gresita" },
    }).as("login");
    cy.visit("/login");
    cy.get("#email").type(ADMIN.email);
    cy.get("#password").type("gresit", { log: false });
    cy.get('button[type="submit"]').click();
    cy.wait("@login");
    cy.get('[role="alert"]').should("be.visible");
    cy.location("pathname").should("eq", "/login");
  });

  it("adminul vede linkul «Administrare» în meniu", () => {
    cy.visit("/", { onBeforeLoad: logatCa(ADMIN) });
    cy.contains("a", "Administrare").should("exist");
  });

  it("studentul NU vede linkul «Administrare»", () => {
    cy.visit("/", { onBeforeLoad: logatCa(STUDENT) });
    cy.contains("a", "Administrare").should("not.exist");
  });

  it("studentul care deschide /admin este trimis la pagina principală", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(STUDENT) });
    cy.location("pathname").should("eq", "/");
  });

  it("/dashboard redirecționează adminul la /admin", () => {
    cy.visit("/dashboard", { onBeforeLoad: logatCa(ADMIN) });
    cy.location("pathname").should("eq", "/admin");
  });

  it("tabul Utilizatori afișează toți utilizatorii", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("Toți (3)").should("be.visible");
    UTILIZATORI.forEach((u) => cy.contains(u.email).should("be.visible"));
  });

  it("căutarea după email filtrează lista", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.get('input[placeholder="Caută după nume sau email..."]').type("blocat@");
    cy.contains("blocat@student.usv.ro").should("be.visible");
    cy.contains("student@student.usv.ro").should("not.exist");
  });

  it("căutare fără rezultat afișează «Niciun utilizator găsit»", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.get('input[placeholder="Caută după nume sau email..."]').type("xyz-inexistent");
    cy.contains("Niciun utilizator găsit").should("be.visible");
  });

  it("filtrul «Admini» arată doar administratorii", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("button", "Admini").click();
    cy.contains("alt.admin@usv.ro").should("be.visible");
    cy.contains("student@student.usv.ro").should("not.exist");
  });

  it("filtrul «Studenți» ascunde administratorii", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("button", "Studenți").click();
    cy.contains("alt.admin@usv.ro").should("not.exist");
    cy.contains("blocat@student.usv.ro").should("be.visible");
  });

  it("utilizatorul blocat are eticheta «Blocat» și butonul «Deblochează»", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("Blocat").should("be.visible");
    cy.contains("button", "Deblochează").should("have.length", 1);
  });

  it("deblocarea trimite cererea corectă și afișează confirmarea", () => {
    cy.intercept("POST", "**/api/v1/users/3/unblock", {
      body: { ...UTILIZATORI[2], isBlocked: false, noShowCount: 0 },
    }).as("deblocare");
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("button", "Deblochează").click();
    cy.wait("@deblocare").its("request.headers.authorization").should("eq", "Bearer token-test");
    cy.contains("a fost deblocat").should("be.visible");
  });

  it("eroare la deblocare (404) afișează un mesaj de eroare", () => {
    cy.intercept("POST", "**/api/v1/users/3/unblock", {
      statusCode: 404,
      body: { detail: "Utilizatorul 3 nu exista" },
    }).as("deblocare");
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    deschideTabUtilizatori();
    cy.contains("button", "Deblochează").click();
    cy.wait("@deblocare");
    cy.contains("nu exista").should("be.visible");
  });


  it("deconectarea adminului șterge sesiunea", () => {
    cy.visit("/admin", { onBeforeLoad: logatCa(ADMIN) });
    cy.get('button[aria-label="Deconectare"]:visible').first().click();
    cy.window().its("localStorage.usv_token").should("be.undefined");
    cy.visit("/admin");
    cy.location("pathname").should("eq", "/login");
  });
});
