/** localStorage-ის გასაღები — ThemeSwitch და ქვედა სკრიპტი ერთსა და იმავეს კითხულობენ. */
export const THEME_KEY = 'theme';

/**
 * <head>-ში ჩასასმელი სკრიპტი — თემა გვერდის დახატვამდე დგება, რომ
 * მუქ თემაში თეთრი გვერდი წამით არ აციმციმდეს.
 *
 * ცალკე ფაილშია და არა ThemeSwitch-ში: 'use client' მოდულიდან სერვერის
 * კომპონენტში შემოტანილი მნიშვნელობა სტრიქონი აღარ არის.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem('${THEME_KEY}');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}`;
