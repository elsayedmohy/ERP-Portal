export interface User {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly phoneNumber: string;
  readonly role: RoleSummery;
  readonly permissions?: readonly string[];
}
export interface RoleSummery {
  readonly id: string;
  readonly name: string;
}
