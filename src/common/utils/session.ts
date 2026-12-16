/** B 站接口的「账号未登录 / 登录态失效」返回码。 */
export const SESSION_EXPIRED_CODE = -101;

/** 登录态失效：页面据此渲染「登录已失效」而不是通用错误。 */
export class SessionExpiredError extends Error {
  constructor() {
    super("SESSION_EXPIRED");
    this.name = "SessionExpiredError";
  }
}

export const isSessionExpiredCode = (code?: number) => code === SESSION_EXPIRED_CODE;
