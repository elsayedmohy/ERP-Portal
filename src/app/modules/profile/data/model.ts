export interface User {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly phoneNumber: string;
  readonly role: RoleSummery;
  /**
   * Not returned by the backend yet. When it is, the permission service uses it
   * instead of the role → permission fallback matrix.
   */
  readonly permissions?: readonly string[];
}
export interface RoleSummery {
  readonly id: string;
  readonly name: string;
}
