/// <reference types="cypress" />

// TC-E2E-01: flux complet student – login → rezervare teren → anulare → logout
// Precondiții: backend pornit (proxy /api → localhost:8210), frontend pornit pe localhost:8200.
describe("TC-E2E-01: Flux complet student", () => {
  const email = "cypress.test@student.usv.ro";
  const parola = "Cypress123!";

  it("se autentifică, rezervă un interval liber și apoi îl anulează", () => {
    cy.intercept("POST", "**/api/v1/auth/login").as("login");
    cy.intercept("POST", "**/api/v1/reservations").as("creareRezervare");
    cy.intercept("DELETE", "**/api/v1/reservations/*").as("anulareRezervare");

    // Pasul 1–2: login
    cy.visit("/login");
    cy.get("#email").type(email);
    cy.get("#password").type(parola, { log: false });
    cy.get('button[type="submit"]').click();
    cy.wait("@login").its("response.statusCode").should("eq", 200);
    cy.location("pathname").should("not.eq", "/login");

    // Pasul 3: pagina de rezervare a resursei 1, ziua de mâine
    cy.visit("/rezerva/1");
    cy.get('button[aria-label^="Azi"]').next("button").click();
    cy.get('button[aria-label^="Azi"]').next("button").should("have.attr", "aria-pressed", "true");

    // Pasul 4: primul interval liber + confirmare în BookingVerificationModal
    cy.get('button[aria-label$=", liber"]')
      .first()
      .then(($slot) => {
        const interval = $slot.attr("aria-label")!.split(",")[0];
        cy.wrap(interval).as("interval");
        cy.wrap($slot).click();
      });
    cy.get('button[aria-pressed="true"][aria-label$=", selectat"]').should("exist");
    cy.contains("button", "Confirmă rezervarea").click();
    cy.get('[role="dialog"]').contains("button", "Confirmă rezervarea").click();
    cy.wait("@creareRezervare").then(({ response }) => {
      expect(response?.statusCode).to.eq(201);
      cy.wrap(response?.body.id).as("idRezervare");
    });
    cy.contains("Rezervarea a fost confirmată cu succes!").should("be.visible");

    // Pasul 5: rezervarea apare în „Rezervările mele” (card identificat după #USV-{id})
    cy.visit("/rezervarile-mele");
    cy.get<number>("@idRezervare").then((id) => {
      cy.contains(`#USV-${id}`)
        .closest(':has(button:contains("Anulează rezervarea"))')
        .as("cardRezervare");
    });
    cy.get("@cardRezervare").should("be.visible");

    // Pasul 6: anulare
    cy.get("@cardRezervare").contains("button", "Anulează rezervarea").click();
    cy.get('[role="dialog"]').contains("button", "Confirmă anularea").click();
    cy.wait("@anulareRezervare").its("response.statusCode").should("be.oneOf", [200, 204]);

    // Pasul 7: deconectare
    cy.get('button[aria-label="Deconectare"]:visible').first().click();
    cy.location("pathname").should("match", /^\/(login)?$/);
  });
});
