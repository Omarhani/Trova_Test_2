// Made by Trova, do not edit. Trova writes this file again from the page elements it found on the live pages.
// Your own page files use these elements; a change you need goes through Trova.
import { By } from "../by";

export class SignInElements {
  // اسم المستخدم
  static readonly asmAlmstkhdmText = By.xpath("//*[text()[contains(normalize-space(), 'اسم المستخدم')]]");

  // التالي button
  // Kept this name because your code uses it; its readable name is altalyButton
  // Not seen lately
  static readonly button = By.xpath("//*[self::button or @role='button'][normalize-space()='التالي' or @aria-label='التالي' or @value='التالي']");

  // رمز الحساب field
  // Kept this name because your code uses it; its readable name is rmzAlhsabField
  // Not seen lately
  static readonly field = By.xpath("//*[self::input or self::textarea or @role='textbox'][@aria-label='رمز الحساب' or @placeholder='رمز الحساب' or @id=//label[normalize-space()='رمز الحساب']/@for]");

  // كلمة السر
  static readonly klmaAlsrText = By.xpath("//*[text()[contains(normalize-space(), 'كلمة السر')]]");
}
