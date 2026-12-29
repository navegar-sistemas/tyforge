import { UseCase, isSuccess, isFailure } from "tyforge";
import type { Exceptions, Result, ResultPromise } from "tyforge";
import { DtoCreateUser } from "./11-dto";
import { User } from "./12-aggregates";

console.log("=== UseCase (orchestration) ===\n");

// ═══════════════════════════════════════════════════════════════════
// USE CASE — receives already-validated DTO, returns Result with domain model
// ═══════════════════════════════════════════════════════════════════

class RegisterUser extends UseCase<DtoCreateUser, Result<User, Exceptions>> {
  protected readonly _classInfo = { name: "RegisterUser", version: "1.0.0", description: "Registra um novo usuário" };

  async execute(dto: DtoCreateUser): ResultPromise<User, Exceptions> {
    // 1. Aggregate receives TypeFields from DTO -> applies business rules
    const userResult = User.create({
      name: dto.body.name,
      email: dto.body.email,
      age: dto.body.age,
    });
    if (isFailure(userResult)) return userResult;

    const user = userResult.value;

    // 2. Persist and dispatch events
    console.log("  [repo] Salvando:", user.toJSON().id);
    for (const event of user.getDomainEvents()) {
      console.log("  [event]", event.eventName, event.payload);
    }
    user.clearDomainEvents();

    return userResult;
  }
}

// ═══════════════════════════════════════════════════════════════════
// EXECUTE (simulates controller)
// ═══════════════════════════════════════════════════════════════════

async function main() {
  const useCase = new RegisterUser();

  // Success — controller creates DTO, UseCase receives already validated
  const dtoResult = DtoCreateUser.create({ name: "Maria Silva", email: "maria@test.com", age: 28 });
  if (isSuccess(dtoResult)) {
    const userResult = await useCase.execute(dtoResult.value);
    if (isSuccess(userResult)) console.log("\nResultado:", userResult.value.toJSON());
  }

  // DTO error — controller handles before calling UseCase
  const badDto = DtoCreateUser.create({ name: "Bad", email: "invalid", age: 25 });
  if (isFailure(badDto)) {
    console.log("\nErro na validação (controller):", badDto.error.detail);
  }

  // Aggregate error — business rule (UseCase returns the failure)
  const minorDto = DtoCreateUser.create({ name: "Menor", email: "menor@test.com", age: 15 });
  if (isSuccess(minorDto)) {
    const minorResult = await useCase.execute(minorDto.value);
    if (isFailure(minorResult)) console.log("Erro de negócio:", minorResult.error.detail);
  }
}

main().then(() => console.log("\n✅ Exemplo 10 concluído"));
