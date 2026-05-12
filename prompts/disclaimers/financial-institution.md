# Disclaimer — Instituição Financeira

Copie o bloco abaixo para o CLAUDE.md do projeto que for de instituição financeira.

---

> **REGRA OBRIGATÓRIA — Instituição Financeira:**
>
> Este app é de uma **instituição financeira (IF)**, não de um banco. Por regulação do BACEN, a IF não pode se apresentar como banco.
>
> **PROIBIDO** (faz a IF parecer banco):
> - Nomes de classes, módulos ou features: `BankService`, `BancoStore`, `BankingModule`
> - Textos de UI: "Banco Digital", "Seu banco na palma da mão", "serviços bancários"
> - Documentação do app: "aplicativo bancário", "plataforma de banco"
>
> **PERMITIDO** (campos técnicos do sistema financeiro):
> - TypeFields do TyForge: `FBankCode`, `FBankBranch`, `FBankAccountNumber`, `FBankAccountType`
> - Propriedades de domain models: `bankIspb: FBankCode`, `branch: FBankBranch`
> - Referências a códigos bancários (ISPB, agência, conta) — são termos técnicos do SPB/BACEN, não identidade da IF
