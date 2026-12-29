import { Class } from "@tyforge/domain-models/class.base";

/**
 * Abstract base for application layer use cases.
 *
 * Declare `TOutput` as `Result<T, Exceptions>`: expected failures are returned
 * with `err()`, so the signature shows that the use case can fail and the
 * compiler requires the caller to handle it.
 *
 * Throwing is not the default. It is allowed only where returning a `Result`
 * cannot fulfil a business rule, and the consumer project should record that
 * decision in an ADR (Architecture Decision Record).
 *
 * @example
 * class RegisterUser extends UseCase<DtoCreateUser, Result<User, Exceptions>> {
 *   async execute(dto: DtoCreateUser): ResultPromise<User, Exceptions> {
 *     return User.create({ name: dto.body.name, email: dto.body.email });
 *   }
 * }
 */
export abstract class UseCase<TInput, TOutput> extends Class {
  abstract execute(input: TInput): Promise<TOutput>;
}
