import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { PermissionCode } from '@core/auth/permissions';

type Requirement = PermissionCode | readonly PermissionCode[] | null;

/**
 * Structural directive that renders its content only when the signed-in user
 * has at least one of the required permission codes.
 *
 * ```html
 * <a *hasPermission="'users.write'" tuiButton routerLink="new">New user</a>
 * ```
 */
@Directive({ selector: '[hasPermission]' })
export class HasPermissionDirective {
  private readonly permissions = inject(PermissionService);
  private readonly template = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);

  readonly hasPermission = input<Requirement>(null);
  readonly hasPermissionElse = input<TemplateRef<unknown> | null>(null);

  constructor() {
    effect(() => {
      const required = this.hasPermission();
      const elseTemplate = this.hasPermissionElse();

      this.viewContainer.clear();

      if (this.permissions.hasAny(required)) {
        this.viewContainer.createEmbeddedView(this.template);
      } else if (elseTemplate) {
        this.viewContainer.createEmbeddedView(elseTemplate);
      }
    });
  }
}
