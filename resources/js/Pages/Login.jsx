import GuestLayout from '../Components/GuestLayout';
import LoginForm from '../Components/LoginForm';

export default function Login() {
    return (
        <GuestLayout title="Log in">
            <div className="flex w-full justify-center py-2 sm:py-6">
                <div className="w-full max-w-sm min-w-0">
                    <LoginForm heading="Log in" />
                </div>
            </div>
        </GuestLayout>
    );
}
