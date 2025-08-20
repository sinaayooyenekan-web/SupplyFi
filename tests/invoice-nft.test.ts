import { describe, it, expect, beforeEach } from "vitest";

interface Invoice {
  owner: string;
  amount: bigint;
  dueDate: bigint;
  issuedTo: string;
  disputed: boolean;
}

interface Metadata {
  description: string;
  issuerName: string;
  reference: string;
}

interface Financing {
  financed: boolean;
  financier: string | null;
}

interface Event {
  eventType: string;
  invoiceId: bigint;
  caller: string;
  timestamp: bigint;
}

interface MockContract {
  admin: string;
  paused: boolean;
  totalInvoices: bigint;
  financingContract: string | null;
  verificationContract: string | null;
  invoices: Map<bigint, Invoice>;
  invoiceMetadata: Map<bigint, Metadata>;
  invoiceOwnership: Map<bigint, string>;
  invoiceFinancing: Map<bigint, Financing>;
  events: Map<bigint, Event>;
  lastEventId: bigint;
  MAX_INVOICES: bigint;
  blockHeight: bigint;

  isAdmin(caller: string): boolean;
  setPaused(caller: string, pause: boolean): { value: boolean } | { error: number };
  setFinancingContract(caller: string, newContract: string | null): { value: boolean } | { error: number };
  setVerificationContract(caller: string, newContract: string | null): { value: boolean } | { error: number };
  transferAdmin(caller: string, newAdmin: string): { value: boolean } | { error: number };
  mintInvoice(
    caller: string,
    invoiceId: bigint,
    amount: bigint,
    dueDate: bigint,
    issuedTo: string,
    description: string,
    issuerName: string,
    reference: string
  ): { value: boolean } | { error: number };
  transferInvoice(caller: string, invoiceId: bigint, recipient: string): { value: boolean } | { error: number };
  burnInvoice(caller: string, invoiceId: bigint): { value: boolean } | { error: number };
  updateMetadata(
    caller: string,
    invoiceId: bigint,
    description: string,
    issuerName: string,
    reference: string
  ): { value: boolean } | { error: number };
  markDisputed(caller: string, invoiceId: bigint): { value: boolean } | { error: number };
  resolveDispute(caller: string, invoiceId: bigint): { value: boolean } | { error: number };
}

const mockContract: MockContract = {
  admin: "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM",
  paused: false,
  totalInvoices: 0n,
  financingContract: null,
  verificationContract: null,
  invoices: new Map(),
  invoiceMetadata: new Map(),
  invoiceOwnership: new Map(),
  invoiceFinancing: new Map(),
  events: new Map(),
  lastEventId: 0n,
  MAX_INVOICES: 1_000_000n,
  blockHeight: 100n,

  isAdmin(caller: string) {
    return caller === this.admin;
  },

  setPaused(caller: string, pause: boolean) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.paused = pause;
    return { value: true };
  },

  setFinancingContract(caller: string, newContract: string | null) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.financingContract = newContract;
    return { value: true };
  },

  setVerificationContract(caller: string, newContract: string | null) {
    if (!this.isAdmin(caller)) return { error: 100 };
    this.verificationContract = newContract;
    return { value: true };
  },

  transferAdmin(caller: string, newAdmin: string) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (newAdmin === "SP000000000000000000002Q6VF78") return { error: 105 };
    this.admin = newAdmin;
    return { value: true };
  },

  mintInvoice(caller: string, invoiceId: bigint, amount: bigint, dueDate: bigint, issuedTo: string,
              description: string, issuerName: string, reference: string) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (issuedTo === "SP000000000000000000002Q6VF78") return { error: 105 };
    if (amount <= 0n) return { error: 106 };
    if (dueDate <= this.blockHeight) return { error: 101 };
    if (this.totalInvoices >= this.MAX_INVOICES) return { error: 102 };
    if (this.invoices.has(invoiceId)) return { error: 102 };
    this.invoices.set(invoiceId, { owner: caller, amount, dueDate, issuedTo, disputed: false });
    this.invoiceMetadata.set(invoiceId, { description, issuerName, reference });
    this.invoiceOwnership.set(invoiceId, caller);
    this.invoiceFinancing.set(invoiceId, { financed: false, financier: null });
    this.totalInvoices += 1n;
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "mint", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },

  transferInvoice(caller: string, invoiceId: bigint, recipient: string) {
    if (this.paused) return { error: 104 };
    if (recipient === "SP000000000000000000002Q6VF78") return { error: 105 };
    const invoice = this.invoices.get(invoiceId);
    if (!invoice) return { error: 103 };
    if (caller !== invoice.owner) return { error: 100 };
    if (invoice.disputed) return { error: 108 };
    this.invoices.set(invoiceId, { ...invoice, owner: recipient });
    this.invoiceOwnership.set(invoiceId, recipient);
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "transfer", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },

  burnInvoice(caller: string, invoiceId: bigint) {
    if (this.paused) return { error: 104 };
    const invoice = this.invoices.get(invoiceId);
    if (!invoice) return { error: 103 };
    if (caller !== invoice.owner) return { error: 100 };
    if (invoice.disputed) return { error: 108 };
    const financing = this.invoiceFinancing.get(invoiceId);
    if (!financing || financing.financed) return { error: 110 };
    this.invoices.delete(invoiceId);
    this.invoiceMetadata.delete(invoiceId);
    this.invoiceOwnership.delete(invoiceId);
    this.invoiceFinancing.delete(invoiceId);
    this.totalInvoices -= 1n;
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "burn", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },

  updateMetadata(caller: string, invoiceId: bigint, description: string, issuerName: string, reference: string) {
    if (!this.isAdmin(caller)) return { error: 100 };
    if (!this.invoices.has(invoiceId)) return { error: 103 };
    this.invoiceMetadata.set(invoiceId, { description, issuerName, reference });
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "update-metadata", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },

  markDisputed(caller: string, invoiceId: bigint) {
    if (!this.verificationContract || caller !== this.verificationContract) return { error: 100 };
    const invoice = this.invoices.get(invoiceId);
    if (!invoice) return { error: 103 };
    if (invoice.disputed) return { error: 108 };
    this.invoices.set(invoiceId, { ...invoice, disputed: true });
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "disputed", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },

  resolveDispute(caller: string, invoiceId: bigint) {
    if (!this.isAdmin(caller)) return { error: 100 };
    const invoice = this.invoices.get(invoiceId);
    if (!invoice) return { error: 103 };
    if (!invoice.disputed) return { error: 109 };
    this.invoices.set(invoiceId, { ...invoice, disputed: false });
    this.lastEventId += 1n;
    this.events.set(this.lastEventId, { eventType: "resolve-dispute", invoiceId, caller, timestamp: this.blockHeight });
    return { value: true };
  },
};

describe("SupplyFi Invoice NFT Contract", () => {
  beforeEach(() => {
    mockContract.admin = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
    mockContract.paused = false;
    mockContract.totalInvoices = 0n;
    mockContract.financingContract = null;
    mockContract.verificationContract = null;
    mockContract.invoices = new Map();
    mockContract.invoiceMetadata = new Map();
    mockContract.invoiceOwnership = new Map();
    mockContract.invoiceFinancing = new Map();
    mockContract.events = new Map();
    mockContract.lastEventId = 0n;
    mockContract.blockHeight = 100n;
  });

  it("should allow admin to mint an invoice NFT", () => {
    const result = mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    expect(result).toEqual({ value: true });
    expect(mockContract.invoices.get(1n)).toEqual({
      owner: mockContract.admin,
      amount: 1000n,
      dueDate: 200n,
      issuedTo: "ST2CY5...",
      disputed: false,
    });
    expect(mockContract.totalInvoices).toBe(1n);
    expect(mockContract.events.get(1n)).toEqual({
      eventType: "mint",
      invoiceId: 1n,
      caller: mockContract.admin,
      timestamp: 100n,
    });
  });

  it("should prevent non-admin from minting", () => {
    const result = mockContract.mintInvoice(
      "ST2CY5...",
      1n,
      1000n,
      200n,
      "ST3NB...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    expect(result).toEqual({ error: 100 });
  });

  it("should prevent minting with invalid amount", () => {
    const result = mockContract.mintInvoice(
      mockContract.admin,
      1n,
      0n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    expect(result).toEqual({ error: 106 });
  });

  it("should allow owner to transfer invoice NFT", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    const result = mockContract.transferInvoice(mockContract.admin, 1n, "ST3NB...");
    expect(result).toEqual({ value: true });
    expect(mockContract.invoices.get(1n)?.owner).toBe("ST3NB...");
    expect(mockContract.invoiceOwnership.get(1n)).toBe("ST3NB...");
  });

  it("should prevent transfer when paused", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    mockContract.setPaused(mockContract.admin, true);
    const result = mockContract.transferInvoice(mockContract.admin, 1n, "ST3NB...");
    expect(result).toEqual({ error: 104 });
  });

  it("should allow owner to burn invoice NFT", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    const result = mockContract.burnInvoice(mockContract.admin, 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.invoices.has(1n)).toBe(false);
    expect(mockContract.totalInvoices).toBe(0n);
  });

  it("should allow admin to update metadata", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    const result = mockContract.updateMetadata(
      mockContract.admin,
      1n,
      "Updated invoice",
      "New Supplier",
      "INV002"
    );
    expect(result).toEqual({ value: true });
    expect(mockContract.invoiceMetadata.get(1n)).toEqual({
      description: "Updated invoice",
      issuerName: "New Supplier",
      reference: "INV002",
    });
  });

  it("should allow verification contract to mark invoice as disputed", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    mockContract.setVerificationContract(mockContract.admin, "ST4RE...");
    const result = mockContract.markDisputed("ST4RE...", 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.invoices.get(1n)?.disputed).toBe(true);
  });

  it("should allow admin to resolve dispute", () => {
    mockContract.mintInvoice(
      mockContract.admin,
      1n,
      1000n,
      200n,
      "ST2CY5...",
      "Invoice for goods",
      "Supplier Inc",
      "INV001"
    );
    mockContract.setVerificationContract(mockContract.admin, "ST4RE...");
    mockContract.markDisputed("ST4RE...", 1n);
    const result = mockContract.resolveDispute(mockContract.admin, 1n);
    expect(result).toEqual({ value: true });
    expect(mockContract.invoices.get(1n)?.disputed).toBe(false);
  });
});