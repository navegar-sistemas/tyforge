import {
  Dto, DtoReq, SchemaBuilder, FString, FText, FEmail, FInt,
  isSuccess, isFailure, ok, Result, Exceptions,
} from "tyforge";
import type { ISchema, InferProps, InferJson, TDtoReqProps, TDtoReqPropsJson } from "tyforge";

const createAddressDtoSchema = {
  street: { type: FString },
  city: { type: FString },
  number: { type: FInt, required: false },
} satisfies ISchema;

export type TDtoCreateAddressProps = InferProps<typeof createAddressDtoSchema>;
export type TDtoCreateAddressJson = InferJson<typeof createAddressDtoSchema>;

const createAddressDtoValidator = SchemaBuilder.compile(createAddressDtoSchema);

interface TDtoCreateAddressFullProps extends TDtoReqProps { body: TDtoCreateAddressProps }
interface TDtoCreateAddressFullJson extends TDtoReqPropsJson { body: TDtoCreateAddressJson }

export class DtoCreateAddress extends DtoReq<TDtoCreateAddressFullProps, TDtoCreateAddressFullJson> {
  protected readonly _classInfo = { name: "DtoCreateAddress", version: "1.0.0", description: "DTO de endereço" };
  readonly body: TDtoCreateAddressProps;

  private constructor(body: TDtoCreateAddressProps) {
    super();
    this.body = body;
  }

  static create(requestBody: TDtoCreateAddressJson): Result<DtoCreateAddress, Exceptions> {
    const result = createAddressDtoValidator.create(requestBody);
    if (isFailure(result)) return result;
    return ok(new DtoCreateAddress(result.value));
  }
}

const createUserDtoSchema = {
  name: { type: FString },
  email: { type: FEmail },
  age: { type: FInt },
} satisfies ISchema;

export type TDtoCreateUserProps = InferProps<typeof createUserDtoSchema>;
export type TDtoCreateUserJson = InferJson<typeof createUserDtoSchema>;

const createUserDtoValidator = SchemaBuilder.compile(createUserDtoSchema);

interface TDtoCreateUserFullProps extends TDtoReqProps { body: TDtoCreateUserProps }
interface TDtoCreateUserFullJson extends TDtoReqPropsJson { body: TDtoCreateUserJson }

export class DtoCreateUser extends DtoReq<TDtoCreateUserFullProps, TDtoCreateUserFullJson> {
  protected readonly _classInfo = { name: "DtoCreateUser", version: "1.0.0", description: "DTO de usuário" };
  readonly body: TDtoCreateUserProps;

  private constructor(body: TDtoCreateUserProps) {
    super();
    this.body = body;
  }

  static create(requestBody: TDtoCreateUserJson): Result<DtoCreateUser, Exceptions> {
    const result = createUserDtoValidator.create(requestBody);
    if (isFailure(result)) return result;
    return ok(new DtoCreateUser(result.value));
  }
}

const createOrderDtoSchema = {
  customerName: { type: FString },
  customerEmail: { type: FEmail },
  total: { type: FInt },
} satisfies ISchema;

export type TDtoCreateOrderProps = InferProps<typeof createOrderDtoSchema>;
export type TDtoCreateOrderJson = InferJson<typeof createOrderDtoSchema>;

const createOrderDtoValidator = SchemaBuilder.compile(createOrderDtoSchema);

interface TDtoCreateOrderFullProps extends TDtoReqProps { body: TDtoCreateOrderProps }
interface TDtoCreateOrderFullJson extends TDtoReqPropsJson { body: TDtoCreateOrderJson }

export class DtoCreateOrder extends DtoReq<TDtoCreateOrderFullProps, TDtoCreateOrderFullJson> {
  protected readonly _classInfo = { name: "DtoCreateOrder", version: "1.0.0", description: "DTO de pedido" };
  readonly body: TDtoCreateOrderProps;

  private constructor(body: TDtoCreateOrderProps) {
    super();
    this.body = body;
  }

  static create(requestBody: TDtoCreateOrderJson): Result<DtoCreateOrder, Exceptions> {
    const result = createOrderDtoValidator.create(requestBody);
    if (isFailure(result)) return result;
    return ok(new DtoCreateOrder(result.value));
  }
}

// Fora de HTTP: DtoIn na entrada e DtoOut na saída, os dois sobre Dto
const pdfConvertInSchema = {
  fileName: { type: FString },
  html: { type: FText },
} satisfies ISchema;

export type TDtoInPdfConvertProps = InferProps<typeof pdfConvertInSchema>;
export type TDtoInPdfConvertJson = InferJson<typeof pdfConvertInSchema>;

const pdfConvertInValidator = SchemaBuilder.compile(pdfConvertInSchema);

export class DtoInPdfConvert extends Dto<TDtoInPdfConvertProps, TDtoInPdfConvertJson> implements TDtoInPdfConvertProps {
  protected readonly _classInfo = { name: "DtoInPdfConvert", version: "1.0.0", description: "Entrada da conversão de HTML em PDF" };
  readonly fileName: FString;
  readonly html: FText;

  private constructor(props: TDtoInPdfConvertProps) {
    super();
    this.fileName = props.fileName;
    this.html = props.html;
  }

  static create<T = TDtoInPdfConvertJson>(data: T): Result<DtoInPdfConvert, Exceptions> {
    const result = pdfConvertInValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new DtoInPdfConvert(result.value));
  }
}

const pdfConvertOutSchema = {
  path: { type: FString },
  pages: { type: FInt },
} satisfies ISchema;

export type TDtoOutPdfConvertProps = InferProps<typeof pdfConvertOutSchema>;
export type TDtoOutPdfConvertJson = InferJson<typeof pdfConvertOutSchema>;

const pdfConvertOutValidator = SchemaBuilder.compile(pdfConvertOutSchema);

export class DtoOutPdfConvert extends Dto<TDtoOutPdfConvertProps, TDtoOutPdfConvertJson> implements TDtoOutPdfConvertProps {
  protected readonly _classInfo = { name: "DtoOutPdfConvert", version: "1.0.0", description: "Resultado da conversão de HTML em PDF" };
  readonly path: FString;
  readonly pages: FInt;

  private constructor(props: TDtoOutPdfConvertProps) {
    super();
    this.path = props.path;
    this.pages = props.pages;
  }

  static create<T = TDtoOutPdfConvertJson>(data: T): Result<DtoOutPdfConvert, Exceptions> {
    const result = pdfConvertOutValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new DtoOutPdfConvert(result.value));
  }
}

if (import.meta.main) {
  console.log("=== DTOs ===\n");

  const addressDto = DtoCreateAddress.create({ street: "Rua X", city: "SP", number: 123 });
  if (isSuccess(addressDto)) console.log("AddressDto:", addressDto.value.toJSON());

  const userDto = DtoCreateUser.create({ name: "Maria", email: "maria@test.com", age: 28 });
  if (isSuccess(userDto)) console.log("UserDto:", userDto.value.toJSON());

  const orderDto = DtoCreateOrder.create({ customerName: "Maria", customerEmail: "maria@test.com", total: 15990 });
  if (isSuccess(orderDto)) console.log("OrderDto:", orderDto.value.toJSON());

  const pdfIn = DtoInPdfConvert.create({ fileName: "contrato.pdf", html: "<h1>Contrato</h1>" });
  if (isSuccess(pdfIn)) console.log("PdfIn:", pdfIn.value.toJSON());

  const pdfOut = DtoOutPdfConvert.create({ path: "output/contrato.pdf", pages: 1 });
  if (isSuccess(pdfOut)) console.log("PdfOut:", pdfOut.value.toJSON());

  const bad = DtoCreateUser.create({ name: "", email: "invalid", age: 0 });
  if (isFailure(bad)) console.log("\nErro:", bad.error.field, "-", bad.error.detail);

  console.log("\n✅ Exemplo 11 concluído");
}
