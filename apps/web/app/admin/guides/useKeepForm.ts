'use client';

import { startTransition, type FormEvent } from 'react';

/**
 * ფორმის გაგზავნა ველების გასუფთავების გარეშე.
 *
 * React 19 `<form action>`-ს გაგზავნის შემდეგ ყოველთვის ასუფთავებს —
 * შეცდომის დროსაც. ბარათის გრძელი ტექსტი ასე ერთ ვალიდაციის შეცდომაზე
 * დაიკარგებოდა, ამიტომ onSubmit-ით ვაგზავნით.
 */
export function keepFormSubmit(formAction: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };
}
