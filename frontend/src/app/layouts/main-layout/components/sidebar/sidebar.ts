import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-sidebar',
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
})
export class Sidebar {
  protected readonly navegation = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Countries', path: '/countries' },
    { label: 'Products', path: '/products' },
    { label: 'Trade', path: '/trade' },
    { label: 'Ingestions', path: '/ingestions' },
  ]
}
