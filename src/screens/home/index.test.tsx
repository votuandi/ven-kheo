import { render, screen } from '@testing-library/react-native';

import { Home } from '@/screens/home';

describe('Home', () => {
  it('hiện tên app', async () => {
    await render(<Home />);
    expect(screen.getByRole('header', { name: 'Vén Khéo' })).toBeOnTheScreen();
  });
});
