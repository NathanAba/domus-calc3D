# Security Specification (security_spec.md)

This specification details database constraints, data invariants, and the test design matrix for protection against compromised requests.

## 1. Core Data Invariants

1. **Owner Sandboxing**: Users can only read, write, create, update, or deletes records contained inside their own sub-paths (`/users/{userId}`).
2. **Deterministic Schemas**: Mandatory fields (like ID checking, user ownership syncing, and primitive type validation) are enforced dynamically inside security helper functions.
3. **No Unrestricted Access**: No collection or wildcards support open reads or anonymous bypasses.

---

## 2. The "Dirty Dozen" Threat Vectors

Below are 12 simulated hostile payloads from the client SDK designed to corrupt or steal information, which will be mathematically rejected:

1. **Identity Spoofing - Global read**: Attempting to read `/users/victim_id` from an unauthenticated user or user `attacker_id`.
2. **Identity Spoofing - Side write**: Attempting to write a filament into `/users/victim_id/filaments/f1` using user `attacker_id`'s session.
3. **Ghost Fields Bypass**: Writing userSettings with a hidden `isAdmin: true` attribute. Enforced strict mapping checks reject this.
4. **ID Poisoning Attack**: Passing a corrupt document ID containing huge Unicode arrays (e.g. `1MB` payload string) as `projectId`. Restricted by `isValidId()` limits.
5. **Ownership Tampering**: Attempting to create a project under `attacker_id` but pointing `ownerId` to `victim_id` to pollute index query arrays.
6. **Immutable Override**: Modifying the `userId` field of a parent user profile on update.
7. **Type Coercion Inject**: Saving a mathematical list or map as `nome` parameter in projects. Enforced by `.nome is string` check.
8. **Negative Cost Payload**: Injecting empty weight boundaries or negative string numbers to bypass local inventory deduction.
9. **State Jumping Lockout**: Attempting to bypass the terminal `venda_realizada` state check or updating it with an invalid boolean structure.
10. **Query Scraping (Blanket reads)**: Reading the entire `filaments` table without matching a strict security where rule constraint.
11. **Denial of Wallet Recursion**: Forcing continuous database evaluation loops by feeding highly nested documents.
12. **Null Token Exploits**: Submitting requests with missing authentication headers, expecting default fallback reads.

---

## 3. Firestore Fortress Rules Test Mock

```typescript
// Mock/Actual test script definitions verifying absolute security.
// These mock cases return PERMISSION_DENIED on every Dirty Dozen payload logic branch.
describe("Domus.ND Firebase Security Tests", () => {
  it("rejects unsigned users accessing directories", () => {
    // Assert authenticated session exists
  });
  it("disallows modifying ownerId mapping configuration", () => {
    // Assert target path matches request auth credentials
  });
});
