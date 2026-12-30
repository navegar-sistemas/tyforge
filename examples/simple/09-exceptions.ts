import {
  Exceptions, ExceptionValidation, ExceptionBusiness,
  ExceptionNotFound, ExceptionAuth,
  ExceptionOptimisticLock, OHttpStatus,
} from "tyforge";
import type { IExceptionDetails } from "tyforge";

console.log("=== Exceptions (RFC 7807) ===\n");

// ExceptionValidation
const validation = ExceptionValidation.create("email", "Email inválido");
console.log("Validation:", validation.toJSON());
// { type, title, detail, status, code, field: "email", retriable }

// ExceptionBusiness — factory methods
const duplicate = ExceptionBusiness.duplicateEntry("email");
console.log("\nBusiness (duplicate):", duplicate.toJSON());

const notAllowed = ExceptionBusiness.operationNotAllowed();
console.log("Business (not allowed):", notAllowed.status);

const invalidRule = ExceptionBusiness.invalidBusinessRule("saldo insuficiente");
console.log("Business (rule):", invalidRule.detail);

const notFound = ExceptionBusiness.notFound("Usuário");
console.log("Business (not found):", notFound.status);

// ExceptionNotFound
console.log("\nExceptionNotFound disponível:", ExceptionNotFound.name);

// ExceptionAuth
console.log("ExceptionAuth disponível:", ExceptionAuth.name);

// ExceptionOptimisticLock
const lock = ExceptionOptimisticLock.create("Order", "123");
console.log("\nOptimisticLock:", lock.toJSON());
console.log("Status:", lock.status);

// Exception do projeto — em um projeto real, fica em order.exception.ts
class ExceptionOrder extends Exceptions {
  override readonly typeInference = "ExceptionOrder";

  private constructor(details: IExceptionDetails) {
    super(details);
  }

  static alreadyShipped(orderId: string): ExceptionOrder {
    return new ExceptionOrder({
      type: "order/already-shipped",
      title: "Pedido já enviado",
      detail: "O pedido já foi enviado e não pode mais ser alterado",
      status: OHttpStatus.CONFLICT,
      instance: "",
      uri: "",
      code: "ORDER_ALREADY_SHIPPED",
      additionalFields: { orderId },
      retriable: false,
    });
  }
}

const shipped = ExceptionOrder.alreadyShipped("42");
console.log("\nDo projeto:", shipped.toJSON());

// Todas herdam de Exceptions
console.log("\nHerança:");
console.log("validation instanceof Exceptions:", validation instanceof Exceptions);
console.log("duplicate instanceof Exceptions:", duplicate instanceof Exceptions);
console.log("lock instanceof Exceptions:", lock instanceof Exceptions);
console.log("shipped instanceof Exceptions:", shipped instanceof Exceptions);

console.log("\n✅ Exemplo 09 concluído");
