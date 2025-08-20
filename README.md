# SupplyFi

A blockchain-powered platform for decentralized supply chain financing, enabling suppliers to tokenize unpaid invoices as NFTs, access instant liquidity from investor pools, and automate repayments upon invoice settlement — all on-chain, reducing delays, costs, and intermediaries in global supply chains.

---

## Overview

SupplyFi consists of four main smart contracts that together form a transparent, efficient, and decentralized ecosystem for supply chain financing:

1. **Invoice NFT Contract** – Issues and manages NFTs representing tokenized invoices.
2. **Financing Pool Contract** – Manages liquidity pools where investors fund invoice financing.
3. **Loan Execution Contract** – Automates lending, interest calculations, and repayments.
4. **Oracle Verification Contract** – Connects with off-chain data for invoice validation and payment confirmation.

---

## Features

- **Invoice tokenization** as NFTs for verifiable ownership and transfer  
- **Liquidity pools** for investors to earn yields on financed invoices  
- **Automated lending** with dynamic interest rates based on risk  
- **Instant liquidity** for suppliers without traditional banks  
- **On-chain repayments** triggered by payment confirmations  
- **Risk assessment** integrated via oracles for invoice authenticity  
- **Governance hooks** for community-driven platform updates  
- **Transparent audit trails** for all financing transactions  
- **Collateral management** to protect investors from defaults  

---

## Smart Contracts

### Invoice NFT Contract
- Mint NFTs for invoices with metadata (amount, due date, parties involved)
- Transfer and burn mechanisms for invoice ownership
- Integration with verification for authenticity checks

### Financing Pool Contract
- Deposit and withdraw funds from investors (using platform tokens)
- Pool allocation for financing specific invoices
- Yield distribution based on successful repayments

### Loan Execution Contract
- Create loans against invoice NFTs with automated interest accrual
- Collateral locking and release upon repayment
- Default handling with liquidation of invoice assets

### Oracle Verification Contract
- Secure fetch of off-chain data for invoice validation (e.g., ERP systems)
- Trigger events for payment confirmations and disputes
- Data integrity checks to prevent fraud

---

## Installation

1. Install [Clarinet CLI](https://docs.hiro.so/clarinet/getting-started)
2. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/supplyfi.git
   ```
3. Run tests:
    ```bash
    npm test
    ```
4. Deploy contracts:
    ```bash
    clarinet deploy
    ```

## Usage

Each smart contract operates independently but integrates with others for a complete supply chain financing experience.
Refer to individual contract documentation for function calls, parameters, and usage examples.

## License

MIT License