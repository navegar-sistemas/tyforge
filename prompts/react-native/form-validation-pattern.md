# Padrão de Validação de Formulários — TyForge + React Native

## Conceito: validação em 2 momentos

| Momento | Quando | O que faz |
|---------|--------|-----------|
| **Campo (onBlur)** | Usuário sai do campo | `FTypeField.create(value)` — valida regras completas do campo individual |
| **Submit** | Botão confirmar | `DtoReq.create(formValues)` — valida todos os campos + regras cruzadas |

### Por que só no blur?

Enquanto digita, o dado é parcial. Mostrar erro de "CEP inválido" quando o usuário digitou 2 de 8 dígitos é ruim para UX. O erro só aparece quando sai do campo.

## Padrão: DtoReq + validação por campo no blur

### 1. DtoReq define o schema do formulário

```typescript
// dtos/dto-req-register.ts
import {
  Dto, SchemaBuilder,
  FString, FEmail, FTransactionPassword,
  isFailure, ok, err,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const schema = {
  name: { type: FString },
  email: { type: FEmail },
  password: { type: FTransactionPassword },
} satisfies ISchema;

type TProps = InferProps<typeof schema>;
type TJson = InferJson<typeof schema>;

const validator = SchemaBuilder.compile(schema);

export class DtoReqRegister extends Dto<
  TProps,
  TJson
> {
  readonly name: FString;
  readonly email: FEmail;
  readonly password: FTransactionPassword;

  protected readonly _classInfo = {
    name: "DtoReqRegister",
    version: "1.0.0",
    description: "Register request",
  };

  private constructor(props: TProps) {
    super();
    this.name = props.name;
    this.email = props.email;
    this.password = props.password;
  }

  static create(
    data: Record<string, unknown>,
  ): Result<DtoReqRegister, Exceptions> {
    const result = validator.create(data);
    if (isFailure(result)) return err(result.error);
    return ok(new DtoReqRegister(result.value));
  }
}
```

### 2. Tela com validação por campo + DtoReq no submit

```typescript
import React, { useState, useCallback } from "react";
import {
  StyleSheet, TextInput, View,
} from "react-native";
import {
  isSuccess, isFailure,
  FString, FEmail, FTransactionPassword,
} from "tyforge";
import type { Result, Exceptions } from "tyforge";
import { DtoReqRegister } from "@core/dtos/dto-req-register";
import { registerUseCase } from "@infrastructure/container";
import { useToast } from "@shared/hooks/useToast";
import { Header } from "@shared/components/Header";
import { ScreenWrapper } from "@shared/components/ScreenWrapper";
import { Typography } from "@shared/components/Typography";
import { SubmitButton } from "@shared/components/SubmitButton";
import { colors, spacing, borderRadius, fonts } from "@core/theme";

export function RegisterScreen() {
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Estado: valores do form (primitivos)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Estado: erros por campo
  const [errors, setErrors] = useState<
    Record<string, string>
  >({});

  // onBlur: valida campo individual com create()
  const validateField = useCallback(
    (
      Field: { create(v: unknown, fp?: string):
        Result<unknown, Exceptions> },
      value: string,
      fieldName: string,
    ) => {
      if (value.length === 0) {
        setErrors((prev) => {
          const next = { ...prev };
          delete next[fieldName];
          return next;
        });
        return;
      }
      const result = Field.create(value, fieldName);
      setErrors((prev) =>
        isFailure(result)
          ? { ...prev, [fieldName]: result.error.detail }
          : (() => {
              const next = { ...prev };
              delete next[fieldName];
              return next;
            })(),
      );
    },
    [],
  );

  // Submit: DtoReq valida tudo junto
  const handleSubmit = useCallback(async () => {
    const dto = DtoReqRegister.create({
      name,
      email,
      password,
    });

    if (isFailure(dto)) {
      showToast(dto.error.detail, "error");
      return;
    }

    setIsLoading(true);

    const result =
      await registerUseCase.execute(dto.value);

    setIsLoading(false);

    if (isFailure(result)) {
      showToast(result.error.detail, "error");
      return;
    }

    showToast("Cadastro realizado.", "success");
  }, [name, email, password]);

  const isValid =
    name.length > 0 &&
    email.length > 0 &&
    password.length > 0 &&
    Object.keys(errors).length === 0;

  return (
    <>
      <Header title="Cadastro" />
      <ScreenWrapper>
        <View style={styles.container}>
          <View style={styles.field}>
            <Typography
              variant="small"
              weight="bold"
            >
              Nome
            </Typography>
            <TextInput
              style={[
                styles.input,
                errors.name && styles.inputError,
              ]}
              value={name}
              onChangeText={setName}
              onBlur={() =>
                validateField(FString, name, "name")
              }
              placeholder="Seu nome"
              placeholderTextColor={colors.textLight}
            />
            {errors.name ? (
              <Typography
                variant="small"
                color={colors.error}
              >
                {errors.name}
              </Typography>
            ) : null}
          </View>

          <View style={styles.field}>
            <Typography
              variant="small"
              weight="bold"
            >
              E-mail
            </Typography>
            <TextInput
              style={[
                styles.input,
                errors.email && styles.inputError,
              ]}
              value={email}
              onChangeText={setEmail}
              onBlur={() =>
                validateField(FEmail, email, "email")
              }
              placeholder="seu@email.com"
              placeholderTextColor={colors.textLight}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {errors.email ? (
              <Typography
                variant="small"
                color={colors.error}
              >
                {errors.email}
              </Typography>
            ) : null}
          </View>

          <View style={styles.field}>
            <Typography
              variant="small"
              weight="bold"
            >
              Senha
            </Typography>
            <TextInput
              style={[
                styles.input,
                errors.password &&
                  styles.inputError,
              ]}
              value={password}
              onChangeText={setPassword}
              onBlur={() =>
                validateField(
                  FTransactionPassword,
                  password,
                  "password",
                )
              }
              placeholder="****"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
              secureTextEntry
            />
            {errors.password ? (
              <Typography
                variant="small"
                color={colors.error}
              >
                {errors.password}
              </Typography>
            ) : null}
          </View>

          <SubmitButton
            label="Cadastrar"
            loadingLabel="Cadastrando..."
            isLoading={isLoading}
            disabled={!isValid}
            onPress={handleSubmit}
          />
        </View>
      </ScreenWrapper>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xl,
  },
  field: {
    marginBottom: spacing.xl,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.lg,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.textColor,
    marginTop: spacing.sm,
  },
  inputError: {
    borderColor: colors.error,
  },
});
```

## Formulário multi-step

Para formulários com várias etapas, cada step valida seus campos no blur. O DtoReq completo é criado no submit final:

```typescript
function useTransferForm() {
  // Step 1: dados da instituição
  const [ispb, setIspb] = useState("");
  const [branch, setBranch] = useState("");
  const [account, setAccount] = useState("");
  const [accountType, setAccountType] =
    useState("");

  // Step 2: valor
  const [amount, setAmount] = useState("");

  // Erros por campo
  const [errors, setErrors] = useState<
    Record<string, string>
  >({});

  const validateField = useCallback(
    (
      Field: { create(v: unknown, fp?: string):
        Result<unknown, Exceptions> },
      value: string,
      name: string,
    ) => {
      if (!value) return;
      const r = Field.create(value, name);
      setErrors((prev) =>
        isFailure(r)
          ? { ...prev, [name]: r.error.detail }
          : (() => {
              const next = { ...prev };
              delete next[name];
              return next;
            })(),
      );
    },
    [],
  );

  // Submit final — DtoReq valida tudo
  const submit = useCallback(async () => {
    // FMoney guarda centavos inteiros; FCurrency converte "1.234,56" em 123456
    const value = FCurrency.formCreate(amount, "value");
    if (isFailure(value)) {
      showToast(value.error.detail, "error");
      return;
    }

    const dto = DtoReqTedTransfer.create({
      bankIspb: ispb,
      branch,
      account,
      accountType,
      value: value.value.getValue(),
    });

    if (isFailure(dto)) {
      showToast(dto.error.detail, "error");
      return;
    }

    return tedTransferUseCase.execute(dto.value);
  }, [ispb, branch, account, accountType, amount]);

  return {
    ispb, setIspb,
    branch, setBranch,
    account, setAccount,
    accountType, setAccountType,
    amount, setAmount,
    errors,
    validateField,
    submit,
  };
}
```

## Comparação de campos (senha/confirmação)

Para campos que precisam ser iguais, comparar com `equals()` do TypeField:

```typescript
const handleSubmit = async () => {
  const pwd = FTransactionPassword.create(
    password,
    "password",
  );
  const confirm = FTransactionPassword.create(
    confirmPassword,
    "confirmPassword",
  );

  if (isFailure(pwd)) {
    showToast(pwd.error.detail, "error");
    return;
  }
  if (isFailure(confirm)) {
    showToast(confirm.error.detail, "error");
    return;
  }
  if (!pwd.value.equals(confirm.value)) {
    showToast("As senhas não coincidem.", "error");
    return;
  }

  // DtoReq com o campo validado
  const dto = DtoReqChangePassword.create({
    password: password,
  });
  // ...
};
```

## Erros comuns

### Hook customizado por campo (duplicação)

```typescript
// ❌ ERRADO — hook por campo duplica o que o DtoReq faz
const name = useTypedField(FString, "name");
const email = useTypedField(FEmail, "email");
const password = useTypedField(FPassword, "password");
// 3 hooks, 3 states, 3 validações separadas

// ✅ CORRETO — DtoReq valida tudo no submit
const dto = DtoReqRegister.create({
  name: nameValue,
  email: emailValue,
  password: passwordValue,
});
// 1 chamada, todos os campos validados
```

### Validação no onChange (erro enquanto digita)

```typescript
// ❌ ERRADO — mostra erro a cada keystroke
onChangeText={(text) => {
  setEmail(text);
  const r = FEmail.create(text);
  if (isFailure(r)) setError(r.error.detail);
}}

// ✅ CORRETO — valida só no blur
onChangeText={setEmail}
onBlur={() => validateField(FEmail, email, "email")}
```

### Lógica de negócio na tela

```typescript
// ❌ ERRADO — regras de negócio na screen
if (password !== confirmPassword) { ... }
if (amount > balance) { ... }

// ✅ CORRETO — regras no UseCase
// DtoReq valida tipos, UseCase valida negócio
const result = await useCase.execute(dto.value);
```

### Primitivos no repository

```typescript
// ❌ ERRADO — primitivos no repository
await repository.create({
  name: nameValue,
  email: emailValue,
});

// ✅ CORRETO — DtoReq ou Aggregate
const dto = DtoReqRegister.create(formValues);
if (isFailure(dto)) return;
await useCase.execute(dto.value);
```

## Resumo

```
Usuário digita
  │ onChangeText → setState (primitivo)
  ▼
Usuário sai do campo
  │ onBlur → FTypeField.create(value)
  │ Se falhou → mostra erro no campo
  ▼
Usuário clica submit
  │ DtoReq.create({ todos os campos })
  │ Se falhou → mostra erro geral
  ▼
UseCase.execute(dto)
  │ Regras de negócio
  │ Repository.create(aggregate)
  ▼
Resultado na UI
```

## Checklist

- [ ] `onChangeText` apenas seta estado (sem validação)
- [ ] `onBlur` valida campo com `FTypeField.create()`
- [ ] Submit usa `DtoReq.create()` para validar tudo
- [ ] Sem hooks customizados de validação por campo
- [ ] Sem validação com `typeof` ou regex manual
- [ ] `equals()` para comparar TypeFields
- [ ] Erro do Result exibido ao usuário
- [ ] `StyleSheet.create()` para estilos
- [ ] Sem lógica de negócio na screen
- [ ] UseCase recebe DtoReq (não primitivos)

## Revisão obrigatória da codebase

Após ler este prompt, revise TODAS as telas com formulário:

1. Listar: `grep -rn "TextInput\|onChangeText" src/ --include="*.tsx" -l`
2. Para cada tela:
   - [ ] Sem `useTypedField` ou hooks de validação por campo
   - [ ] `onBlur` valida com `FTypeField.create()`
   - [ ] Submit usa `DtoReq.create()`
   - [ ] Sem validação no onChange
   - [ ] Sem lógica de negócio na screen
   - [ ] Repository recebe Aggregate (via UseCase)
3. Corrigir diretamente
4. Rodar `npm run typecheck` após cada correção
