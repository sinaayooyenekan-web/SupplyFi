;; Invoice NFT Contract
;; Clarity v2
;; Manages tokenized invoices as NFTs for supply chain financing

;; Error codes
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-INVOICE u101)
(define-constant ERR-ALREADY-MINTED u102)
(define-constant ERR-NOT-MINTED u103)
(define-constant ERR-PAUSED u104)
(define-constant ERR-ZERO-ADDRESS u105)
(define-constant ERR-INVALID-AMOUNT u106)
(define-constant ERR-INVALID-METADATA u107)
(define-constant ERR-DISPUTED u108)
(define-constant ERR-NOT-DISPUTED u109)
(define-constant ERR-INVALID-FINANCING-STATE u110)

;; Contract metadata
(define-constant CONTRACT-NAME "SupplyFi Invoice NFT")
(define-constant NFT-SYMBOL "SFINV")
(define-constant MAX-INVOICES u1000000) ;; Max 1M invoices

;; Admin and contract state
(define-data-var admin principal tx-sender)
(define-data-var paused bool false)
(define-data-var total-invoices uint u0)
(define-data-var financing-contract (optional principal) none)
(define-data-var verification-contract (optional principal) none)

;; Invoice data structures
(define-map invoices uint
  { owner: principal, amount: uint, due-date: uint, issued-to: principal, disputed: bool })
(define-map invoice-metadata uint
  { description: (string-ascii 256), issuer-name: (string-ascii 64), reference: (string-ascii 64) })
(define-map invoice-ownership uint principal)
(define-map invoice-financing uint { financed: bool, financier: (optional principal) })

;; Events for transparency
(define-data-var last-event-id uint u0)
(define-map events uint
  { event-type: (string-ascii 32), invoice-id: uint, caller: principal, timestamp: uint })

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED)))

;; Private helper: emit event
(define-private (emit-event (event-type (string-ascii 32)) (invoice-id uint))
  (let ((event-id (+ (var-get last-event-id) u1)))
    (map-set events event-id
      { event-type: event-type, invoice-id: invoice-id, caller: tx-sender, timestamp: block-height })
    (var-set last-event-id event-id)
    (ok event-id)))

;; Set financing contract
(define-public (set-financing-contract (new-contract (optional principal)))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set financing-contract new-contract)
    (ok true)))

;; Set verification contract
(define-public (set-verification-contract (new-contract (optional principal)))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set verification-contract new-contract)
    (ok true)))

;; Transfer admin rights
(define-public (transfer-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-admin 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set admin new-admin)
    (ok true)))

;; Pause/unpause contract
(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (ok pause)))

;; Mint invoice NFT
(define-public (mint-invoice (invoice-id uint) (amount uint) (due-date uint) (issued-to principal)
                            (description (string-ascii 256)) (issuer-name (string-ascii 64))
                            (reference (string-ascii 64)))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq issued-to 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (> amount u0) (err ERR-INVALID-AMOUNT))
    (asserts! (> due-date block-height) (err ERR-INVALID-INVOICE))
    (asserts! (<= (var-get total-invoices) MAX-INVOICES) (err ERR-ALREADY-MINTED))
    (asserts! (is-none (map-get? invoices invoice-id)) (err ERR-ALREADY-MINTED))
    (map-set invoices invoice-id
      { owner: tx-sender, amount: amount, due-date: due-date, issued-to: issued-to, disputed: false })
    (map-set invoice-metadata invoice-id
      { description: description, issuer-name: issuer-name, reference: reference })
    (map-set invoice-ownership invoice-id tx-sender)
    (map-set invoice-financing invoice-id { financed: false, financier: none })
    (var-set total-invoices (+ (var-get total-invoices) u1))
    (try! (emit-event "mint" invoice-id))
    (ok true)))

;; Transfer invoice NFT
(define-public (transfer-invoice (invoice-id uint) (recipient principal))
  (begin
    (ensure-not-paused)
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (let ((invoice (unwrap! (map-get? invoices invoice-id) (err ERR-NOT-MINTED))))
      (asserts! (is-eq tx-sender (get owner invoice)) (err ERR-NOT-AUTHORIZED))
      (asserts! (not (get disputed invoice)) (err ERR-DISPUTED))
      (map-set invoices invoice-id (merge invoice { owner: recipient }))
      (map-set invoice-ownership invoice-id recipient)
      (try! (emit-event "transfer" invoice-id))
      (ok true))))

;; Burn invoice NFT (e.g., after settlement)
(define-public (burn-invoice (invoice-id uint))
  (begin
    (ensure-not-paused)
    (let ((invoice (unwrap! (map-get? invoices invoice-id) (err ERR-NOT-MINTED))))
      (asserts! (is-eq tx-sender (get owner invoice)) (err ERR-NOT-AUTHORIZED))
      (asserts! (not (get disputed invoice)) (err ERR-DISPUTED))
      (let ((financing (unwrap! (map-get? invoice-financing invoice-id) (err ERR-NOT-MINTED))))
        (asserts! (not (get financed financing)) (err ERR-INVALID-FINANCING-STATE)))
      (map-delete invoices invoice-id)
      (map-delete invoice-metadata invoice-id)
      (map-delete invoice-ownership invoice-id)
      (map-delete invoice-financing invoice-id)
      (var-set total-invoices (- (var-get total-invoices) u1))
      (try! (emit-event "burn" invoice-id))
      (ok true))))

;; Update invoice metadata (e.g., for corrections)
(define-public (update-metadata (invoice-id uint) (description (string-ascii 256))
                               (issuer-name (string-ascii 64)) (reference (string-ascii 64)))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-some (map-get? invoices invoice-id)) (err ERR-NOT-MINTED))
    (map-set invoice-metadata invoice-id
      { description: description, issuer-name: issuer-name, reference: reference })
    (try! (emit-event "update-metadata" invoice-id))
    (ok true)))

;; Mark invoice as disputed
(define-public (mark-disputed (invoice-id uint))
  (begin
    (asserts! (is-some (var-get verification-contract)) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-eq tx-sender (unwrap! (var-get verification-contract) (err ERR-NOT-AUTHORIZED))) (err ERR-NOT-AUTHORIZED))
    (let ((invoice (unwrap! (map-get? invoices invoice-id) (err ERR-NOT-MINTED))))
      (asserts! (not (get disputed invoice)) (err ERR-DISPUTED))
      (map-set invoices invoice-id (merge invoice { disputed: true }))
      (try! (emit-event "disputed" invoice-id))
      (ok true))))

;; Resolve dispute
(define-public (resolve-dispute (invoice-id uint))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (let ((invoice (unwrap! (map-get? invoices invoice-id) (err ERR-NOT-MINTED))))
      (asserts! (get disputed invoice) (err ERR-NOT-DISPUTED))
      (map-set invoices invoice-id (merge invoice { disputed: false }))
      (try! (emit-event "resolve-dispute" invoice-id))
      (ok true))))

;; Read-only: get invoice details
(define-read-only (get-invoice (invoice-id uint))
  (match (map-get? invoices invoice-id)
    invoice (ok invoice)
    (err ERR-NOT-MINTED)))

;; Read-only: get invoice metadata
(define-read-only (get-invoice-metadata (invoice-id uint))
  (match (map-get? invoice-metadata invoice-id)
    metadata (ok metadata)
    (err ERR-NOT-MINTED)))

;; Read-only: get invoice owner
(define-read-only (get-invoice-owner (invoice-id uint))
  (match (map-get? invoice-ownership invoice-id)
    owner (ok owner)
    (err ERR-NOT-MINTED)))

;; Read-only: get financing status
(define-read-only (get-financing-status (invoice-id uint))
  (match (map-get? invoice-financing invoice-id)
    financing (ok financing)
    (err ERR-NOT-MINTED)))

;; Read-only: get total invoices
(define-read-only (get-total-invoices)
  (ok (var-get total-invoices)))

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin)))

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused)))