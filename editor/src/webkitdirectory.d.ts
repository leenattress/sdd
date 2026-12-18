import 'react';

// Lets an <input type="file"> pick a whole folder. Every current browser supports it.
declare module 'react' {
  interface InputHTMLAttributes<T> {
    webkitdirectory?: string;
  }
}
