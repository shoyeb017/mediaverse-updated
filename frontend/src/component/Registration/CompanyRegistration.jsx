import { imageDataUrl } from "../../lib/uploads";
import { apiFetch, readError } from "../../lib/api";
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './CompanyRegistration.css';
import Footer from '../user/common/Footer.jsx';
import Swal from 'sweetalert2'

const CompanyRegistration = () => {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
    description: '',
    imageUrl: '',
  });

  const [imageUpload, setImageUpload] = useState(null);
  const navigate = useNavigate();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const checkUsernameExists = async (username) => {
    try {
      console.log('Checking username:', username);

      const response = await apiFetch('/registration/company/check-username', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username }), // Send username as an object
      });
      if (response.status === 409) {
        console.log('Username already exists.');
        return true;
      }
      console.log('Username is available.');
      return false;
    } catch (error) {
      console.error('Error checking username:', error);
      return false;
    }
  };



  const handleSubmit = async (e) => {
    e.preventDefault();
    for (const key in formData) {
      if (formData[key] === '' && key !== 'imageUrl') {
        alert('Please fill in the ${key} field.');
        return;
      }
    }

    if (!imageUpload) {
      alert('Please upload an image.');
      return;
    }

    // Check if username already exists
    const usernameExists = await checkUsernameExists(formData.username);
    if (usernameExists) {
      console.log('Username already exists.');
      Swal.fire({
        title: 'Username already exists!',
        text: 'Please choose a different username.',
        icon: 'warning',
        confirmButtonText: 'OK'
      })
      return;
    }

    try {
      const image = await imageDataUrl(imageUpload);
      const updatedFormData = { ...formData, image };

      // Send the form data to the backend
      const response = await apiFetch('/registration/company', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedFormData),
      });
      if (response.status === 201) {
        alert('Registration successful!');
        setFormData({
          username: '',
          password: '',
          name: '',
          email: '',
          description: '',
          imageUrl: '',
        });

        navigate('/');
      } else {
        alert(await readError(response, 'Registration failed. Please try again.'));
      }
    } catch (error) {
      console.error('Error during registration:', error);
      alert(error.message || 'Registration could not be completed.');
    }
  };

  return (
    <>
      <h2 className="title">Company Registration</h2>
      <div className="registration-container-company">
        <form onSubmit={handleSubmit} className="registration-form">
          <div className="form-group">
            <label>Upload Image:</label>
            <input
              type="file"
              onChange={(event) => {
                setImageUpload(event.target.files[0]);
              }}
              required
            />
          </div>
          <div className="form-group">
            <label>Username:</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Password:</label>
            <input
              type="password"
              minLength={4}
              maxLength={128}
              autoComplete="new-password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Name:</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Email:</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Description:</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              required
            />
          </div>
          <button type="submit" className="btn-register">
            Register
          </button>
        </form>
      </div>
      <Footer />
    </>
  );
};

export default CompanyRegistration;
